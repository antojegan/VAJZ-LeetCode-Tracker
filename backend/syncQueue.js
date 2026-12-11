import { Group, Problem, SyncJob } from './models.js';
import { fetchUserProfile, fetchUserRecentSubmissions } from './leetcodeService.js';

const DELAY_BETWEEN_USERS_MS = 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseProblemSlug(input) {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.includes('leetcode.com')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      const pathParts = url.pathname.split('/').filter(p => p);
      if (pathParts[0] === 'problems') {
        return pathParts[1] || null;
      }
    }
  } catch (err) {}
  const match = trimmed.match(/\/problems\/([a-zA-Z0-9-]+)/);
  if (match && match[1]) return match[1];
  const cleanStr = trimmed.replace(/\/$/, '');
  const lastPart = cleanStr.substring(cleanStr.lastIndexOf('/') + 1);
  return lastPart || trimmed;
}

function calculateStreak(calendarStr) {
  if (!calendarStr) return 0;
  try {
    const calendar = JSON.parse(calendarStr);
    const timestamps = Object.keys(calendar).map(Number).sort((a, b) => b - a);
    if (timestamps.length === 0) return 0;

    const today = new Date();
    const formatDate = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    
    const activeDays = new Set();
    for (const ts of timestamps) {
      const d = new Date(ts * 1000);
      activeDays.add(formatDate(d));
    }

    let streak = 0;
    let checkDate = new Date();
    
    let formatted = formatDate(checkDate);
    let hasActivityToday = activeDays.has(formatted);
    
    if (!hasActivityToday) {
      checkDate.setDate(checkDate.getDate() - 1);
      formatted = formatDate(checkDate);
      if (!activeDays.has(formatted)) {
        return 0; // Streak broken
      }
    }

    while (activeDays.has(formatted)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
      formatted = formatDate(checkDate);
    }
    return streak;
  } catch (e) {
    console.error("Streak calculation error:", e);
    return 0;
  }
}

/**
 * Synchronize a single user's progress.
 */
export async function syncUserProgress(username) {
  // 1. Find the group containing the student
  const group = await Group.findOne({ 'students.username': username });
  if (!group) {
    throw new Error(`Student "${username}" not found in any group.`);
  }

  // 2. Get all assigned target problems targeting this student's group
  const problemsList = await Problem.find({});
  const targetSlugs = new Set();
  for (const p of problemsList) {
    const isTargeted = !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(group._id.toString());
    if (isTargeted) {
      for (const qUrl of p.questions) {
        const slug = parseProblemSlug(qUrl);
        if (slug) targetSlugs.add(slug);
      }
    }
  }

  const studentIndex = group.students.findIndex(s => s.username === username);
  if (studentIndex === -1) {
    throw new Error(`Student "${username}" not found in group.`);
  }
  const student = group.students[studentIndex];

  // Validate profile URL format
  if (!student.leetcode || !student.leetcode.includes('leetcode.com')) {
    student.lastSyncStatus = 'error';
    student.syncError = `Invalid or malformed LeetCode URL: "${student.leetcode || 'N/A'}"`;
    student.errorType = 'INVALID_URL';
    student.lastSynced = new Date();
    group.students[studentIndex] = student;
    await group.save();
    throw new Error(student.syncError);
  }

  // 3. Fetch profile stats
  let profile = null;
  try {
    profile = await fetchUserProfile(username);
  } catch (err) {
    student.lastSyncStatus = 'error';
    student.syncError = err.message || `Failed to fetch LeetCode profile for "${username}"`;
    student.errorType = err.message?.includes('404') || err.message?.includes('GraphQL') ? '404_NOT_FOUND' : 'SYNC_FAILED';
    student.lastSynced = new Date();
    group.students[studentIndex] = student;
    await group.save();
    throw err;
  }

  if (!profile) {
    student.lastSyncStatus = 'error';
    student.syncError = `LeetCode profile for "${username}" not found (404 Page Error).`;
    student.errorType = '404_NOT_FOUND';
    student.lastSynced = new Date();
    group.students[studentIndex] = student;
    await group.save();
    throw new Error(student.syncError);
  }

  let totalSolved = 0;
  let easySolved = 0;
  let mediumSolved = 0;
  let hardSolved = 0;
  let totalAcSubmissions = 0;
  let totalSubmissions = 0;

  const acNum = profile.submitStats?.acSubmissionNum || [];
  const totalNum = profile.submitStats?.totalSubmissionNum || [];

  for (const item of acNum) {
    if (item.difficulty === 'All') {
      totalSolved = item.count;
      totalAcSubmissions = item.submissions;
    } else if (item.difficulty === 'Easy') {
      easySolved = item.count;
    } else if (item.difficulty === 'Medium') {
      mediumSolved = item.count;
    } else if (item.difficulty === 'Hard') {
      hardSolved = item.count;
    }
  }

  for (const item of totalNum) {
    if (item.difficulty === 'All') {
      totalSubmissions = item.submissions;
    }
  }

  const acceptanceRate = totalSubmissions > 0 
    ? parseFloat(((totalAcSubmissions / totalSubmissions) * 100).toFixed(1)) 
    : 0;

  const ranking = profile.profile?.ranking || 0;
  const avatar = profile.profile?.userAvatar || '';
  const submissionCalendar = profile.submissionCalendar || '{}';
  const currentStreak = calculateStreak(submissionCalendar);

  // 4. Fetch recent submissions (including WA, RE, TLE)
  const recentSubmissions = await fetchUserRecentSubmissions(username, 50);

  // 5. Build checklist completion details
  const completedProblemsSet = new Set(student.completedProblems || []);
  const oldStatusMap = new Map((student.assignedProblemStatus || []).map(item => [item.titleSlug, item]));

  const newStatusList = [];

  for (const slug of targetSlugs) {
    const matchedSubs = recentSubmissions.filter(sub => sub.titleSlug === slug);

    if (matchedSubs.length > 0) {
      const isAccepted = matchedSubs.some(sub => sub.statusDisplay === 'Accepted');
      const latestSub = matchedSubs[0];
      
      const status = isAccepted ? 'Solved' : 'Attempted';
      if (isAccepted) {
        completedProblemsSet.add(slug);
      }

      const accSub = matchedSubs.find(sub => sub.statusDisplay === 'Accepted') || latestSub;
      
      newStatusList.push({
        titleSlug: slug,
        status: status,
        completedDate: isAccepted ? new Date(Number(accSub.timestamp) * 1000) : new Date(Number(latestSub.timestamp) * 1000),
        submissionCount: matchedSubs.length,
        runtime: accSub.runtime || 'N/A',
        memory: accSub.memory || 'N/A'
      });
    } else {
      // If not in recent submissions list, check if previously completed
      const wasCompleted = completedProblemsSet.has(slug);
      const oldStatus = oldStatusMap.get(slug);

      if (wasCompleted) {
        newStatusList.push({
          titleSlug: slug,
          status: 'Solved',
          completedDate: oldStatus?.completedDate || student.lastSynced || new Date(),
          submissionCount: oldStatus?.submissionCount || 1,
          runtime: oldStatus?.runtime || 'N/A',
          memory: oldStatus?.memory || 'N/A'
        });
      } else if (oldStatus && oldStatus.status === 'Attempted') {
        newStatusList.push({
          titleSlug: slug,
          status: 'Attempted',
          completedDate: oldStatus.completedDate,
          submissionCount: oldStatus.submissionCount,
          runtime: oldStatus.runtime,
          memory: oldStatus.memory
        });
      } else {
        newStatusList.push({
          titleSlug: slug,
          status: 'Not Solved',
          completedDate: null,
          submissionCount: 0,
          runtime: 'N/A',
          memory: 'N/A'
        });
      }
    }
  }

  // Update student properties
  student.totalSolved = totalSolved;
  student.easySolved = easySolved;
  student.mediumSolved = mediumSolved;
  student.hardSolved = hardSolved;
  student.acceptanceRate = acceptanceRate;
  student.ranking = ranking;
  student.avatar = avatar;
  student.currentStreak = currentStreak;
  student.submissionCalendar = submissionCalendar;
  student.completedProblems = Array.from(completedProblemsSet);
  student.assignedProblemStatus = newStatusList;
  student.lastSynced = new Date();

  student.lastSyncStatus = 'success';
  student.syncError = totalSolved === 0 ? 'Student profile has 0 total solved problems.' : null;
  student.errorType = totalSolved === 0 ? 'ZERO_SOLVED' : null;

  // Save nested document in group
  group.students[studentIndex] = student;
  await group.save();

  return student;
}

/**
 * Background task to synchronize all users in the database.
 */
export async function syncAllUsers() {
  let activeJob = await SyncJob.findOne({ status: 'running' });
  if (activeJob) {
    console.log('Sync job already running.');
    return activeJob;
  }

  const groups = await Group.find({});
  const allStudents = [];
  for (const g of groups) {
    for (const s of g.students) {
      allStudents.push({ username: s.username, groupName: g.groupName });
    }
  }

  if (allStudents.length === 0) {
    console.log('No users to sync.');
    const job = new SyncJob({
      status: 'completed',
      progress: 0,
      total: 0,
      startedAt: new Date(),
      completedAt: new Date()
    });
    await job.save();
    return job;
  }

  const job = new SyncJob({
    status: 'running',
    progress: 0,
    total: allStudents.length,
    startedAt: new Date()
  });
  await job.save();

  (async () => {
    try {
      console.log(`Starting bulk sync for ${allStudents.length} students...`);
      for (let i = 0; i < allStudents.length; i++) {
        const student = allStudents[i];
        try {
          await syncUserProgress(student.username);
        } catch (err) {
          console.error(`Failed to sync user ${student.username}:`, err.message);
        }

        job.progress = i + 1;
        await job.save();

        if (i < allStudents.length - 1) {
          await sleep(DELAY_BETWEEN_USERS_MS);
        }
      }

      job.status = 'completed';
      job.completedAt = new Date();
      await job.save();
      console.log('Bulk sync completed successfully!');
    } catch (error) {
      console.error('Error in bulk sync background task:', error);
      job.status = 'failed';
      job.completedAt = new Date();
      job.errorMessage = error.message;
      await job.save();
    }
  })();

  return job;
}

/**
 * Returns the status of the current or most recent sync job.
 */
export async function getSyncJobStatus() {
  let job = await SyncJob.findOne({ status: 'running' });
  if (!job) {
    job = await SyncJob.findOne({}).sort({ startedAt: -1 });
  }
  return job || { status: 'idle', progress: 0, total: 0 };
}

