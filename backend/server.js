import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import net from 'net';
import { fileURLToPath } from 'node:url';
import { requireGoogleSignIn } from './hosted-auth.js';
import { restoreInitialSnapshot } from './restore-snapshot.js';
import { Group, Problem, QuestionCache, SyncJob } from './models.js';
import { fetchProblemDetails } from './leetcodeService.js';
import { syncAllUsers, syncUserProgress, getSyncJobStatus } from './syncQueue.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/leetcode_tracker';

const hosted = process.env.VAJZ_HOSTED === 'true' || Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
if (hosted) {
  requireGoogleSignIn(app);
  restoreInitialSnapshot();
} else {
  app.use(cors());
}
app.use(express.json());

// Check if MongoDB is listening on port 27017
function checkMongoRunning(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

const mongoHost = '127.0.0.1';
const mongoPort = 27017;
const isMongoRunning = await checkMongoRunning(mongoHost, mongoPort);

async function cleanupStaleSyncJobs() {
  try {
    let activeJob = await SyncJob.findOne({ status: 'running' });
    while (activeJob) {
      activeJob.status = 'failed';
      activeJob.completedAt = new Date();
      activeJob.errorMessage = 'Server restarted or crashed during sync job.';
      await activeJob.save();
      console.log(`Marked stale sync job ${activeJob._id || 'unknown'} as failed.`);
      activeJob = await SyncJob.findOne({ status: 'running' });
    }
  } catch (error) {
    console.error('Error cleaning up stale sync jobs:', error);
  }
}

if (process.env.USE_JSON_DB === 'true') {
  console.log('USE_JSON_DB is enabled. Using local JSON database (db.json)...');
  global.useJsonDb = true;
  cleanupStaleSyncJobs();
} else if (isMongoRunning) {
  mongoose.connect(MONGODB_URI)
    .then(() => {
      console.log('Connected to MongoDB successfully!');
      cleanupStaleSyncJobs();
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err.message);
      console.log('Falling back to local JSON database (db.json)...');
      global.useJsonDb = true;
      cleanupStaleSyncJobs();
    });
} else {
  console.log('MongoDB service is offline on 127.0.0.1:27017.');
  console.log('Falling back to local JSON database (db.json)...');
  global.useJsonDb = true;
  cleanupStaleSyncJobs();
}


/**
 * Helper to parse LeetCode profile links and extract username.
 */
function parseLeetCodeUsername(input) {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.includes('leetcode.com')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      const pathParts = url.pathname.split('/').filter(p => p);
      if (pathParts[0] === 'u') {
        return pathParts[1] || null;
      }
      return pathParts[0] || null;
    }
  } catch (err) {}

  const cleanStr = trimmed.replace(/\/$/, '');
  const lastPart = cleanStr.substring(cleanStr.lastIndexOf('/') + 1);
  return lastPart || trimmed;
}

/**
 * Helper to parse LeetCode problem links and extract title slug.
 */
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
  if (match && match[1]) {
    return match[1];
  }

  const cleanStr = trimmed.replace(/\/$/, '');
  const lastPart = cleanStr.substring(cleanStr.lastIndexOf('/') + 1);
  return lastPart || trimmed;
}

/**
 * GET /api/dashboard
 */
app.get('/api/dashboard', async (req, res) => {
  try {
    const groups = await Group.find({});
    const problems = await Problem.find({});
    const questionCache = await QuestionCache.find({});

    let totalUsers = 0;
    groups.forEach(g => {
      totalUsers += g.students.length;
    });

    const targetSlugs = new Set();
    problems.forEach(p => {
      p.questions.forEach(qUrl => {
        const slug = parseProblemSlug(qUrl);
        if (slug) targetSlugs.add(slug);
      });
    });
    const totalProblems = targetSlugs.size;

    let totalAssignmentsSolved = 0;
    let totalPossibleAssignments = 0;

    groups.forEach(g => {
      const gProblems = problems.filter(p => !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(g._id.toString()));
      const gTargetSlugs = new Set();
      gProblems.forEach(p => {
        p.questions.forEach(qUrl => {
          const slug = parseProblemSlug(qUrl);
          if (slug) gTargetSlugs.add(slug);
        });
      });

      g.students.forEach(s => {
        let count = 0;
        const completedSet = new Set(s.completedProblems || []);
        gTargetSlugs.forEach(slug => {
          if (completedSet.has(slug)) count++;
        });
        totalAssignmentsSolved += count;
        totalPossibleAssignments += gTargetSlugs.size;
      });
    });

    const overallCompletionRate = totalPossibleAssignments > 0 
      ? Math.round((totalAssignmentsSolved / totalPossibleAssignments) * 100) 
      : 0;

    res.json({
      summary: {
        totalUsers,
        totalProblems,
        overallCompletionRate
      },
      groups,
      problems,
      questionCache
    });
  } catch (error) {
    console.error('Dashboard Error:', error);
    res.status(500).json({ error: 'Failed to retrieve dashboard data.' });
  }
});

/**
 * POST /api/groups
 */
app.post('/api/groups', async (req, res) => {
  try {
    const { groupName } = req.body;
    if (!groupName) return res.status(400).json({ error: 'Group name is required.' });

    const existing = await Group.findOne({ groupName });
    if (existing) return res.status(400).json({ error: 'Group name already exists.' });

    const newGroup = new Group({ groupName, students: [] });
    await newGroup.save();
    res.json({ message: `Group "${groupName}" successfully created.`, group: newGroup });
  } catch (err) {
    console.error('Create Group Error:', err);
    res.status(500).json({ error: 'Failed to create group.' });
  }
});

/**
 * PUT /api/groups/:id
 */
app.put('/api/groups/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { groupName } = req.body;
    if (!groupName) return res.status(400).json({ error: 'Group name is required.' });

    // In JSON fallback, findOneAndUpdate is implemented. Real mongoose needs group update.
    let group = await Group.findOne({ _id: id });
    if (!group) return res.status(404).json({ error: 'Group not found.' });

    group.groupName = groupName;
    await group.save();
    res.json({ message: 'Group name successfully updated.', group });
  } catch (err) {
    console.error('Edit Group Error:', err);
    res.status(500).json({ error: 'Failed to update group.' });
  }
});

/**
 * DELETE /api/groups/:id
 */
app.delete('/api/groups/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Group.findOneAndDelete({ _id: id });
    if (!deleted) return res.status(404).json({ error: 'Group not found.' });
    res.json({ message: `Group "${deleted.groupName}" successfully deleted.` });
  } catch (err) {
    console.error('Delete Group Error:', err);
    res.status(500).json({ error: 'Failed to delete group.' });
  }
});

/**
 * POST /api/groups/:groupId/students
 */
app.post('/api/groups/:groupId/students', async (req, res) => {
  try {
    const { groupId } = req.params;
    const { name, leetcode, students } = req.body;

    const group = await Group.findOne({ _id: groupId });
    if (!group) return res.status(404).json({ error: 'Group not found.' });

    const listToAdd = students || [{ name, leetcode }];
    const addedList = [];
    const skippedList = [];

    for (const s of listToAdd) {
      if (!s.name || !s.leetcode) continue;
      const username = parseLeetCodeUsername(s.leetcode);
      if (!username) continue;

      const existing = await Group.findOne({ 'students.username': username });
      if (existing) {
        skippedList.push({ username, reason: `Already in cohort: ${existing.groupName}` });
        continue;
      }

      const newStudent = {
        name: s.name,
        leetcode: s.leetcode.includes('leetcode.com') ? s.leetcode : `https://leetcode.com/u/${username}/`,
        username,
        totalSolved: 0,
        easySolved: 0,
        mediumSolved: 0,
        hardSolved: 0,
        completedProblems: [],
        assignedProblemStatus: [],
        lastSynced: null
      };

      group.students.push(newStudent);
      addedList.push(username);

      syncUserProgress(username).catch(err => {
        console.error(`Initial sync failed for new student ${username}:`, err.message);
      });
    }

    await group.save();
    res.json({
      message: `Successfully added ${addedList.length} student(s) to group "${group.groupName}".`,
      added: addedList,
      skipped: skippedList
    });
  } catch (err) {
    console.error('Add Student Error:', err);
    res.status(500).json({ error: 'Failed to add student.' });
  }
});

/**
 * PUT /api/groups/:groupId/students/:username
 */
app.put('/api/groups/:groupId/students/:username', async (req, res) => {
  try {
    const { groupId, username } = req.params;
    const { name, leetcode } = req.body;

    const group = await Group.findOne({ _id: groupId });
    if (!group) return res.status(404).json({ error: 'Group not found.' });

    const idx = group.students.findIndex(s => s.username === username);
    if (idx === -1) return res.status(404).json({ error: 'Student not found in this group.' });

    if (name) group.students[idx].name = name;
    if (leetcode) {
      const newUsername = parseLeetCodeUsername(leetcode);
      if (newUsername && newUsername !== username) {
        const existing = await Group.findOne({ 'students.username': newUsername });
        if (existing) return res.status(400).json({ error: `LeetCode profile already tracked in group "${existing.groupName}"` });
        group.students[idx].username = newUsername;
        group.students[idx].leetcode = leetcode;
      }
    }

    await group.save();
    res.json({ message: 'Student details successfully updated.', student: group.students[idx] });
  } catch (err) {
    console.error('Update Student Error:', err);
    res.status(500).json({ error: 'Failed to update student details.' });
  }
});

/**
 * DELETE /api/groups/:groupId/students/:username
 */
app.delete('/api/groups/:groupId/students/:username', async (req, res) => {
  try {
    const { groupId, username } = req.params;
    const group = await Group.findOne({ _id: groupId });
    if (!group) return res.status(404).json({ error: 'Group not found.' });

    const idx = group.students.findIndex(s => s.username === username);
    if (idx === -1) return res.status(404).json({ error: 'Student not found in this group.' });

    group.students.splice(idx, 1);
    await group.save();
    res.json({ message: `Student "${username}" successfully removed from tracker.` });
  } catch (err) {
    console.error('Delete Student Error:', err);
    res.status(500).json({ error: 'Failed to remove student.' });
  }
});

/**
 * POST /api/problems
 */
app.post('/api/problems', async (req, res) => {
  try {
    const { date, links, groupIds } = req.body;
    if (!date || !links) {
      return res.status(400).json({ error: 'Date and links are required.' });
    }

    const inputLinks = Array.isArray(links)
      ? links
      : links.split(/[\n,;]+/).map(l => l.trim()).filter(Boolean);

    // Create a new Problem document so distinct classes can have independent assignments on the same date
    const problemObj = new Problem({ date, questions: [], groupIds: groupIds || [] });

    const importedSlugs = [];
    const skippedSlugs = [];
    const failedSlugs = [];

    for (const link of inputLinks) {
      const slug = parseProblemSlug(link);
      if (!slug) continue;

      if (problemObj.questions.includes(link)) {
        skippedSlugs.push(slug);
        continue;
      }

      try {
        let cacheEntry = await QuestionCache.findOne({ titleSlug: slug });
        if (!cacheEntry) {
          const details = await fetchProblemDetails(slug);
          if (!details) {
            failedSlugs.push({ slug, reason: 'Problem not found on LeetCode' });
            continue;
          }
          cacheEntry = new QuestionCache({
            title: details.title,
            titleSlug: details.titleSlug,
            difficulty: details.difficulty,
            url: link.includes('leetcode.com') ? link : `https://leetcode.com/problems/${slug}/`
          });
          await cacheEntry.save();
        }
        problemObj.questions.push(cacheEntry.url);
        importedSlugs.push(slug);
      } catch (err) {
        console.error(`Failed to import problem ${slug}:`, err.message);
        failedSlugs.push({ slug, reason: err.message });
      }
    }

    await problemObj.save();
    res.json({
      message: `Successfully assigned ${importedSlugs.length} problem(s) to ${date}.`,
      problem: problemObj,
      imported: importedSlugs,
      skipped: skippedSlugs,
      failed: failedSlugs
    });
  } catch (error) {
    console.error('Import Problems Error:', error);
    res.status(500).json({ error: 'Failed to import problems.' });
  }
});

/**
 * PUT /api/problems/:id
 */
app.put('/api/problems/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { date: newDate, links, groupIds } = req.body;
    if (!links) return res.status(400).json({ error: 'Links are required.' });

    let problemObj = await Problem.findOne({ _id: id });
    if (!problemObj) {
      problemObj = await Problem.findOne({ date: id });
    }
    if (!problemObj) return res.status(404).json({ error: 'No assignments found for this problem.' });

    if (newDate) {
      problemObj.date = newDate;
    }
    if (groupIds !== undefined) {
      problemObj.groupIds = groupIds;
    }

    const inputLinks = Array.isArray(links)
      ? links
      : links.split(/[\n,;]+/).map(l => l.trim()).filter(Boolean);

    const newQuestions = [];
    for (const link of inputLinks) {
      const slug = parseProblemSlug(link);
      if (!slug) continue;

      let cacheEntry = await QuestionCache.findOne({ titleSlug: slug });
      if (!cacheEntry) {
        try {
          const details = await fetchProblemDetails(slug);
          if (details) {
            cacheEntry = new QuestionCache({
              title: details.title,
              titleSlug: details.titleSlug,
              difficulty: details.difficulty,
              url: link.includes('leetcode.com') ? link : `https://leetcode.com/problems/${slug}/`
            });
            await cacheEntry.save();
          }
        } catch (e) {}
      }
      const finalUrl = cacheEntry ? cacheEntry.url : (link.includes('leetcode.com') ? link : `https://leetcode.com/problems/${slug}/`);
      newQuestions.push(finalUrl);
    }

    problemObj.questions = newQuestions;
    await problemObj.save();
    res.json({ message: `Successfully updated problems for ${problemObj.date}.`, problem: problemObj });
  } catch (err) {
    console.error('Update Problem Error:', err);
    res.status(500).json({ error: 'Failed to update problem list.' });
  }
});

/**
 * DELETE /api/problems/:id
 */
app.delete('/api/problems/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let deleted = await Problem.findOneAndDelete({ _id: id });
    if (!deleted) {
      deleted = await Problem.findOneAndDelete({ date: id });
    }
    if (!deleted) {
      return res.status(404).json({ error: 'No problem assignments found.' });
    }
    res.json({ message: `Successfully deleted problem assignments.` });
  } catch (error) {
    console.error('Delete Problem Error:', error);
    res.status(500).json({ error: 'Failed to delete problem.' });
  }
});

/**
 * POST /api/sync/all
 */
app.post('/api/sync/all', async (req, res) => {
  try {
    const job = await syncAllUsers();
    res.json({ message: 'Sync process started in the background.', job });
  } catch (error) {
    console.error('Sync All Error:', error);
    res.status(500).json({ error: 'Failed to start sync process.' });
  }
});

/**
 * POST /api/sync/user/:username
 */
app.post('/api/sync/user/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const updatedStudent = await syncUserProgress(username);
    res.json({
      message: `Student "${username}" synced successfully!`,
      student: updatedStudent
    });
  } catch (error) {
    console.error(`Sync Student ${req.params.username} Error:`, error);
    res.status(500).json({ error: error.message || 'Failed to sync student progress.' });
  }
});

/**
 * POST /api/users/:username/problems/:slug/toggle
 */
app.post('/api/users/:username/problems/:slug/toggle', async (req, res) => {
  try {
    const { username, slug } = req.params;
    const group = await Group.findOne({ 'students.username': username });
    if (!group) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    const sIdx = group.students.findIndex(s => s.username === username);
    const student = group.students[sIdx];

    const completedSet = new Set(student.completedProblems || []);
    let statusObj = student.assignedProblemStatus.find(item => item.titleSlug === slug);

    if (!statusObj) {
      statusObj = {
        titleSlug: slug,
        status: 'Not Solved',
        completedDate: null,
        submissionCount: 0,
        runtime: 'N/A',
        memory: 'N/A'
      };
      student.assignedProblemStatus.push(statusObj);
      statusObj = student.assignedProblemStatus[student.assignedProblemStatus.length - 1];
    }

    if (completedSet.has(slug)) {
      completedSet.delete(slug);
      statusObj.status = 'Not Solved';
      statusObj.completedDate = null;
    } else {
      completedSet.add(slug);
      statusObj.status = 'Solved';
      statusObj.completedDate = new Date();
      statusObj.submissionCount = statusObj.submissionCount || 1;
    }

    student.completedProblems = Array.from(completedSet);
    group.students[sIdx] = student;
    await group.save();

    res.json({
      message: `Updated completion status of "${slug}" for student "${username}".`,
      student
    });
  } catch (error) {
    console.error('Toggle Problem Completion Error:', error);
    res.status(500).json({ error: 'Failed to update problem completion status.' });
  }
});

/**
 * POST /api/users/:username/problems/toggle-all
 */
app.post('/api/users/:username/problems/toggle-all', async (req, res) => {
  try {
    const { username } = req.params;
    const { completed } = req.body;
    const group = await Group.findOne({ 'students.username': username });
    if (!group) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    const sIdx = group.students.findIndex(s => s.username === username);
    const student = group.students[sIdx];

    // Find target slugs across dates targeting this student's group
    const problemsList = await Problem.find({});
    const targetSlugs = [];
    problemsList.forEach(p => {
      const isTargeted = !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(group._id.toString());
      if (isTargeted) {
        p.questions.forEach(qUrl => {
          const slug = parseProblemSlug(qUrl);
          if (slug && !targetSlugs.includes(slug)) targetSlugs.push(slug);
        });
      }
    });

    if (completed) {
      student.completedProblems = targetSlugs;
      student.assignedProblemStatus = targetSlugs.map(slug => ({
        titleSlug: slug,
        status: 'Solved',
        completedDate: new Date(),
        submissionCount: 1,
        runtime: 'N/A',
        memory: 'N/A'
      }));
    } else {
      student.completedProblems = [];
      student.assignedProblemStatus = targetSlugs.map(slug => ({
        titleSlug: slug,
        status: 'Not Solved',
        completedDate: null,
        submissionCount: 0,
        runtime: 'N/A',
        memory: 'N/A'
      }));
    }

    group.students[sIdx] = student;
    await group.save();

    res.json({
      message: completed 
        ? `Marked all target problems completed for student "${username}".`
        : `Marked all target problems pending for student "${username}".`,
      student
    });
  } catch (error) {
    console.error('Bulk Toggle Problems Error:', error);
    res.status(500).json({ error: 'Failed to update all problems completion status.' });
  }
});

/**
 * GET /api/sync/status
 */
app.get('/api/sync/status', async (req, res) => {
  try {
    const status = await getSyncJobStatus();
    res.json(status);
  } catch (error) {
    console.error('Sync Status Error:', error);
    res.status(500).json({ error: 'Failed to get sync status.' });
  }
});

/**
 * GET /api/export
 * Downloads/saves all database records into a single consolidated JSON file.
 */
app.get('/api/export', async (req, res) => {
  try {
    const groups = await Group.find({});
    const problems = await Problem.find({});
    const questionCache = await QuestionCache.find({});

    const allData = {
      exportDate: new Date().toISOString(),
      groups,
      problems,
      questionCache
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="leetcode_tracker_all_data.json"');
    res.json(allData);
  } catch (error) {
    console.error('Export Error:', error);
    res.status(500).json({ error: 'Failed to export database data.' });
  }
});

// Start Express Server
if (hosted) {
  app.use(express.static(fileURLToPath(new URL('../frontend/dist', import.meta.url))));
}

app.listen(PORT, () => {
  console.log(`LeetCode Tracker Server running on port ${PORT}`);
});

