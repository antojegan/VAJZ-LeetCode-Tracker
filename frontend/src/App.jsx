import React, { useState, useEffect, useRef } from 'react';
import logo from './assets/logo.png';
import { 
  Users, 
  BookOpen, 
  FileSpreadsheet,
  CheckCircle2, 
  RefreshCw, 
  Download, 
  Search, 
  ChevronDown, 
  Plus, 
  Trash2, 
  ExternalLink,
  Award,
  AlertCircle,
  AlertTriangle,
  ShieldAlert,
  HelpCircle,
  X,
  Sun,
  Moon,
  Calendar,
  Settings,
  ArrowLeft,
  BarChart2,
  Bell,
  Menu,
  Edit2,
  Palette
} from 'lucide-react';

export default function App() {
  const [data, setData] = useState({ 
    summary: { totalUsers: 0, totalProblems: 0, overallCompletionRate: 0 }, 
    groups: [], 
    problems: [], 
    questionCache: [] 
  });
  const [loading, setLoading] = useState(true);
  
  // Navigation Router State
  const [currentView, setCurrentView] = useState('dashboard'); // dashboard, groups, problems, notifications, settings, student-details
  const [selectedStudent, setSelectedStudent] = useState(null);
  
  // UI states
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'theme-purple-cyan');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [problemSearch, setProblemSearch] = useState('');
  
  // Filters
  const [groupFilter, setGroupFilter] = useState('35o19tf'); // Defaults to III BCA
  const [dateFilter, setDateFilter] = useState('all'); // all, today, yesterday, last7, last30, custom
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [problemGroupFilter, setProblemGroupFilter] = useState('all'); // Class filter on problems page
  const [problemDateFilter, setProblemDateFilter] = useState('all');
  const [problemSearchQuery, setProblemSearchQuery] = useState('');
  
  // Forms & Modal states
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  
  const [showAddStudent, setShowAddStudent] = useState(null); // stores groupId
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentLeetcode, setNewStudentLeetcode] = useState('');
  const [addStudentMode, setAddStudentMode] = useState('single'); // 'single' | 'bulk'
  const [bulkStudentText, setBulkStudentText] = useState('');
  const [editingStudent, setEditingStudent] = useState(null); // { groupId, username, name, leetcode }
  
  const [showAddProblem, setShowAddProblem] = useState(false);
  const [problemDate, setProblemDate] = useState('');
  const [problemLinks, setProblemLinks] = useState('');
  const [targetGroupOption, setTargetGroupOption] = useState('all'); // all, custom
  const [selectedTargetGroups, setSelectedTargetGroups] = useState([]);
  
  const [editingProblemId, setEditingProblemId] = useState(null);
  const [editingProblemDateVal, setEditingProblemDateVal] = useState('');
  const [editingProblemLinks, setEditingProblemLinks] = useState('');
  const [editingProblemGroupOption, setEditingProblemGroupOption] = useState('all'); // all, custom
  const [editingProblemGroups, setEditingProblemGroups] = useState([]);
  
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  // Sync state
  const [syncStatus, setSyncStatus] = useState({ status: 'idle', progress: 0, total: 0 });
  const [expandedUsers, setExpandedUsers] = useState({});
  const [toasts, setToasts] = useState([]);
  
  // Pagination & Sorting in Dashboard Table
  const [sortField, setSortField] = useState('completion'); // completion, name, solved
  const [sortOrder, setSortOrder] = useState('desc'); // asc, desc
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const pollIntervalRef = useRef(null);

  // Trigger Toast Notification
  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const fetchData = async () => {
    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) throw new Error('Failed to load dashboard data.');
      const json = await res.json();
      setData(json);
      if (json.groups && json.groups.length > 0) {
        setGroupFilter(prev => {
          const isValidPrev = json.groups.some(g => g._id === prev);
          if (isValidPrev && prev && prev !== 'all') return prev;
          const iiiBca = json.groups.find(g => g.groupName.trim() === 'III BCA' || g.groupName.toLowerCase().includes('iii bca'));
          return iiiBca ? iiiBca._id : json.groups[0]._id;
        });
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchSyncStatus = async () => {
    try {
      const res = await fetch('/api/sync/status');
      if (!res.ok) throw new Error('Failed to load sync status.');
      const status = await res.json();
      setSyncStatus(status);
      
      if (status.status === 'completed' || status.status === 'failed') {
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
          
          fetchData();
          if (status.status === 'completed') {
            showToast('Background sync completed successfully!');
          } else if (status.status === 'failed') {
            showToast(`Sync failed: ${status.errorMessage || 'Unknown error'}`, 'error');
          }
        }
      }
    } catch (err) {
      console.error('Error polling sync status:', err);
    }
  };

  // Poll sync status when sync is active
  useEffect(() => {
    if (syncStatus.status === 'running') {
      if (!pollIntervalRef.current) {
        pollIntervalRef.current = setInterval(fetchSyncStatus, 2000);
      }
    } else {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    }

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [syncStatus.status]);

  // Initial load
  useEffect(() => {
    fetchData();
    fetchSyncStatus();
  }, []);

  // Theme Sync
  useEffect(() => {
    document.body.className = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  const [isSyncingFlaggedOnly, setIsSyncingFlaggedOnly] = useState(false);

  // Handle Sync All
  const handleSyncAll = async () => {
    try {
      setSyncStatus(prev => ({ ...prev, status: 'running', progress: 0 }));
      const res = await fetch('/api/sync/all', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to trigger background synchronization.');
      const json = await res.json();
      showToast(json.message, 'info');
      setSyncStatus(json.job);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Handle Sync Single Student
  const handleSyncSingleStudent = async (username) => {
    try {
      showToast(`Syncing student "${username}"...`, 'info');
      const res = await fetch(`/api/sync/user/${username}`, { method: 'POST' });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || `Failed to sync student "${username}"`);
      }
      const json = await res.json();
      showToast(json.message);
      
      // Update local dashboard states
      setData(prev => ({
        ...prev,
        groups: prev.groups.map(g => ({
          ...g,
          students: g.students.map(s => s.username === username ? json.student : s)
        }))
      }));

      if (selectedStudent && selectedStudent.username === username) {
        setSelectedStudent(json.student);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Handle Sync Flagged Profiles Only
  const handleSyncFlaggedOnly = async () => {
    const flagged = getFlaggedProfiles();
    if (flagged.length === 0) {
      showToast('No flagged error profiles to re-sync.', 'info');
      return;
    }

    try {
      setIsSyncingFlaggedOnly(true);
      showToast(`Re-checking ${flagged.length} flagged profile(s)...`, 'info');
      
      for (let i = 0; i < flagged.length; i++) {
        const student = flagged[i];
        showToast(`Re-syncing (${i + 1}/${flagged.length}): ${student.name}...`, 'info');
        await handleSyncSingleStudent(student.username);
      }

      showToast('Completed re-checking all flagged profiles!');
    } catch (err) {
      showToast(err.message || 'Error re-checking profiles', 'error');
    } finally {
      setIsSyncingFlaggedOnly(false);
    }
  };

  // Group Management Endpoints
  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return;
    try {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupName: newGroupName })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create group');
      showToast(json.message);
      setNewGroupName('');
      setShowAddGroup(false);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleEditGroup = async (id) => {
    if (!editingGroupName.trim()) return;
    try {
      const res = await fetch(`/api/groups/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupName: editingGroupName })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to edit group');
      showToast(json.message);
      setEditingGroupId(null);
      setEditingGroupName('');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteGroup = async (id, name) => {
    if (!confirm(`Are you sure you want to delete group "${name}" and all its students?`)) return;
    try {
      const res = await fetch(`/api/groups/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete group');
      showToast(json.message);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Student Management Endpoints
  const parseBulkStudentText = (text) => {
    const lines = text.split('\n');
    const students = [];

    for (let line of lines) {
      line = line.trim();
      if (!line) continue;

      let name = '';
      let leetcode = '';

      if (line.includes('\t')) {
        const parts = line.split('\t').map(p => p.trim()).filter(Boolean);
        if (parts.length >= 2) {
          name = parts[0];
          leetcode = parts[1];
        }
      } else if (line.includes(',')) {
        const idx = line.indexOf(',');
        name = line.substring(0, idx).trim();
        leetcode = line.substring(idx + 1).trim();
      } else if (line.toLowerCase().includes('leetcode.com')) {
        const linkMatch = line.match(/(https?:\/\/)?(www\.)?leetcode\.com\/[^\s]+/i);
        if (linkMatch) {
          leetcode = linkMatch[0];
          name = line.replace(linkMatch[0], '').replace(/[:,\-]/g, '').trim();
        }
      } else if (line.includes(':')) {
        const idx = line.indexOf(':');
        name = line.substring(0, idx).trim();
        leetcode = line.substring(idx + 1).trim();
      } else if (line.includes('-')) {
        const idx = line.indexOf('-');
        name = line.substring(0, idx).trim();
        leetcode = line.substring(idx + 1).trim();
      } else {
        const parts = line.split(/\s+/);
        if (parts.length >= 2) {
          leetcode = parts[parts.length - 1];
          name = parts.slice(0, parts.length - 1).join(' ');
        }
      }

      if (name && leetcode) {
        if (!leetcode.startsWith('http') && !leetcode.includes('leetcode.com')) {
          leetcode = `https://leetcode.com/u/${leetcode.replace(/^\/+|\/+$/g, '')}/`;
        }
        students.push({ name, leetcode });
      }
    }

    return students;
  };

  const handleAddStudent = async (groupId) => {
    let studentList = [];

    if (addStudentMode === 'single') {
      if (!newStudentName.trim() || !newStudentLeetcode.trim()) {
        showToast('Please fill student name and LeetCode link.', 'error');
        return;
      }
      studentList = [{ name: newStudentName.trim(), leetcode: newStudentLeetcode.trim() }];
    } else {
      if (!bulkStudentText.trim()) {
        showToast('Please paste student names and LeetCode links.', 'error');
        return;
      }
      studentList = parseBulkStudentText(bulkStudentText);
      if (studentList.length === 0) {
        showToast('Could not parse any valid student profiles from the text.', 'error');
        return;
      }
    }

    try {
      const res = await fetch(`/api/groups/${groupId}/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: studentList })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add student');
      showToast(json.message);
      
      if (json.skipped && json.skipped.length > 0) {
        showToast(`Skipped ${json.skipped.length} student(s) - already tracked.`, 'error');
      }

      setNewStudentName('');
      setNewStudentLeetcode('');
      setBulkStudentText('');
      setShowAddStudent(null);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleEditStudent = async () => {
    if (!editingStudent.name.trim() || !editingStudent.leetcode.trim()) return;
    try {
      const res = await fetch(`/api/groups/${editingStudent.groupId}/students/${editingStudent.username}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editingStudent.name, leetcode: editingStudent.leetcode })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update student');
      showToast(json.message);
      setEditingStudent(null);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteStudent = async (groupId, username) => {
    if (!confirm(`Are you sure you want to remove student "${username}" from tracking?`)) return;
    try {
      const res = await fetch(`/api/groups/${groupId}/students/${username}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete student');
      showToast(json.message);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Problem Management Endpoints
  const handleAssignProblems = async () => {
    if (!problemDate || !problemLinks.trim()) {
      showToast('Date and links are required.', 'error');
      return;
    }
    if (targetGroupOption === 'custom' && selectedTargetGroups.length === 0) {
      showToast('Please select at least one target cohort group.', 'error');
      return;
    }
    try {
      const res = await fetch('/api/problems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          date: problemDate, 
          links: problemLinks,
          groupIds: targetGroupOption === 'all' ? [] : selectedTargetGroups
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to assign problems');
      
      let msg = json.message;
      if (json.failed && json.failed.length > 0) {
        msg += ` (${json.failed.length} failed to fetch details)`;
      }
      showToast(msg, json.imported.length > 0 ? 'success' : 'error');

      setProblemDate('');
      setProblemLinks('');
      setTargetGroupOption('all');
      setSelectedTargetGroups([]);
      setShowAddProblem(false);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateProblems = async (problemId) => {
    if (!editingProblemDateVal) {
      showToast('Scheduled date is required.', 'error');
      return;
    }
    if (!editingProblemLinks.trim()) return;
    if (editingProblemGroupOption === 'custom' && editingProblemGroups.length === 0) {
      showToast('Please select at least one target cohort group.', 'error');
      return;
    }
    try {
      const res = await fetch(`/api/problems/${problemId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          date: editingProblemDateVal,
          links: editingProblemLinks,
          groupIds: editingProblemGroupOption === 'all' ? [] : editingProblemGroups
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update problems');
      showToast(json.message);
      setEditingProblemId(null);
      setEditingProblemDateVal('');
      setEditingProblemLinks('');
      setEditingProblemGroupOption('all');
      setEditingProblemGroups([]);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteProblems = async (problemId, dateStr) => {
    if (!confirm(`Are you sure you want to remove problem assignments on date ${dateStr}?`)) return;
    try {
      const res = await fetch(`/api/problems/${problemId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete assignments');
      showToast(json.message);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Checklists manual triggers
  const handleToggleCompletion = async (username, slug) => {
    try {
      const res = await fetch(`/api/users/${username}/problems/${slug}/toggle`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to toggle completion.');
      const json = await res.json();
      showToast(json.message);
      
      setData(prev => ({
        ...prev,
        groups: prev.groups.map(g => ({
          ...g,
          students: g.students.map(s => s.username === username ? json.student : s)
        }))
      }));

      if (selectedStudent && selectedStudent.username === username) {
        setSelectedStudent(json.student);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleAllCompletion = async (username, completed) => {
    try {
      const res = await fetch(`/api/users/${username}/problems/toggle-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed })
      });
      if (!res.ok) throw new Error('Failed to toggle all.');
      const json = await res.json();
      showToast(json.message);

      setData(prev => ({
        ...prev,
        groups: prev.groups.map(g => ({
          ...g,
          students: g.students.map(s => s.username === username ? json.student : s)
        }))
      }));

      if (selectedStudent && selectedStudent.username === username) {
        setSelectedStudent(json.student);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleExpand = (username) => {
    setExpandedUsers(prev => ({ ...prev, [username]: !prev[username] }));
  };

  // CSV Exact Matrix Report Generator (Matches Report Page View)
  const handleExportCSV = () => {
    const students = getFilteredStudentsForReport();
    const cols = getReportColumns();

    if (students.length === 0) {
      showToast('No student data available to export.', 'error');
      return;
    }

    // Header Row 1: Assign Dates
    const headerRow1 = [
      'Sl. No.',
      'Name',
      'LeetCode Profile Link',
      'No.of questions Completed',
      'No.of questions Pending',
      ...cols.map(c => c.formattedDate)
    ];

    // Header Row 2: Problem Titles
    const headerRow2 = [
      '',
      '',
      '',
      '',
      '',
      ...cols.map(c => c.displayTitle)
    ];

    // Header Row 3: STATUS
    const headerRow3 = [
      '',
      '',
      '',
      '',
      '',
      ...cols.map(() => 'STATUS')
    ];

    const dataRows = students.map((s, idx) => {
      const completedSet = new Set(s.completedProblems || []);
      
      let completedCount = 0;
      let pendingCount = 0;

      const statuses = cols.map(c => {
        const isTargeted = !c.groupIds || c.groupIds.length === 0 || c.groupIds.includes(s.groupId);
        if (!isTargeted) return 'N/A';
        if (completedSet.has(c.titleSlug)) {
          completedCount++;
          return 'Completed';
        } else {
          pendingCount++;
          return 'Pending';
        }
      });

      return [
        idx + 1,
        s.name,
        s.leetcode,
        completedCount,
        pendingCount,
        ...statuses
      ];
    });

    const csvContent = [
      headerRow1.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','),
      headerRow2.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','),
      headerRow3.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','),
      ...dataRows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', downloadUrl);
    link.setAttribute('download', `LeetCode_Assignment_Report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exact report matrix exported successfully!');
  };

  // CSV Daily Flattened Report Generator
  const handleExportDailyCSV = () => {
    const students = getFilteredStudentsForReport();
    if (students.length === 0) {
      showToast('No student data available to export.', 'error');
      return;
    }

    const headers = [
      'Student Name',
      'LeetCode Username',
      'LeetCode Rank',
      'Group',
      'Date Assigned',
      'Problem Title',
      'Difficulty',
      'Status',
      'Completed Date',
      'LeetCode Profile URL',
      'Problem URL'
    ];

    const rows = [];

    data.problems.forEach(p => {
      if (!isProblemInDateRange(p.date)) return;
      if (groupFilter && groupFilter !== 'all') {
        const isTargeted = !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(groupFilter);
        if (!isTargeted) return;
      }

      p.questions.forEach(qUrl => {
        let slug = '';
        if (qUrl.includes('leetcode.com')) {
          const match = qUrl.match(/\/problems\/([a-zA-Z0-9-]+)/);
          if (match && match[1]) slug = match[1];
        } else {
          slug = qUrl;
        }
        
        if (!slug) return;

        const cached = (data.questionCache || []).find(c => c.titleSlug === slug || c.url === qUrl);
        const title = cached?.title || slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        const difficulty = cached?.difficulty || 'Easy';
        const url = cached?.url || qUrl;

        students.forEach(s => {
          const isTargeted = !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(s.groupId);
          if (!isTargeted) return;

          const completedSet = new Set(s.completedProblems || []);
          const isCompleted = completedSet.has(slug);
          
          const statusObj = s.assignedProblemStatus?.find(item => item.titleSlug === slug);
          let completedDateStr = 'N/A';
          if (isCompleted) {
            if (statusObj && statusObj.completedDate) {
              completedDateStr = new Date(statusObj.completedDate).toISOString().split('T')[0];
            } else {
              completedDateStr = 'Solved (Date Unknown)';
            }
          }

          rows.push([
            s.name,
            s.username,
            s.ranking || 'N/A',
            s.groupName,
            p.date,
            title,
            difficulty,
            isCompleted ? 'Completed' : 'Pending',
            completedDateStr,
            s.leetcode,
            url
          ]);
        });
      });
    });

    if (rows.length === 0) {
      showToast('No problem data available in this date range.', 'error');
      return;
    }

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', downloadUrl);
    link.setAttribute('download', `LeetCode_Daily_Report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Daily report exported successfully!');
  };

  // CSV Pending Questions List Report Generator
  const handleExportPendingCSV = () => {
    const students = getFilteredStudentsForReport();
    if (students.length === 0) {
      showToast('No student data available to export.', 'error');
      return;
    }

    const headers = [
      'Student Name',
      'LeetCode Username',
      'LeetCode Rank',
      'Group',
      'LeetCode Profile URL',
      'Pending Count',
      'Pending Problems List'
    ];

    const rows = students.map(s => {
      const completedSet = new Set(s.completedProblems || []);
      const sProblems = getAllProblemUrlsAndDetails(s.groupId);
      const pendingProblems = sProblems.filter(p => !completedSet.has(p.titleSlug));
      const pendingListStr = pendingProblems.map(p => `${p.title} (${p.difficulty})`).join(', ');

      return [
        s.name,
        s.username,
        s.ranking || 'N/A',
        s.groupName,
        s.leetcode,
        pendingProblems.length,
        pendingListStr || 'None'
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', downloadUrl);
    link.setAttribute('download', `LeetCode_Pending_Report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Pending report exported successfully!');
  };

  const formatSheetDate = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`; // YYYY-MM-DD -> DD/MM/YYYY
    }
    return dateStr;
  };

  const getFormattedProblemTitle = (slug, rawTitle) => {
    const KNOWN_NUMS = {
      'power-of-two': '231',
      'power-of-four': '342',
      'bulb-switcher': '319',
      'add-digits': '258',
      'count-odd-numbers-in-an-interval-range': '1523',
      'missing-number': '268',
      'perfect-number': '507',
      'reverse-integer': '7',
      'number-of-common-factors': '2427',
      'integer-to-roman': '12',
      'roman-to-integer': '13',
      'factorial-trailing-zeroes': '172',
      'happy-number': '202',
      'find-the-duplicate-number': '287',
      'reverse-linked-list': '206',
      'two-sum': '1',
      'valid-parentheses': '20',
      'plus-one': '66'
    };

    if (/^\d+\./.test(rawTitle)) return rawTitle;
    const num = KNOWN_NUMS[slug];
    if (num) return `${num}. ${rawTitle}`;
    return rawTitle;
  };

  const getReportColumns = () => {
    const cols = [];
    const sortedProblems = [...data.problems].sort((a, b) => new Date(a.date) - new Date(b.date));

    sortedProblems.forEach(p => {
      if (!isProblemInDateRange(p.date)) return;

      // Only include problems assigned to the selected cohort
      if (groupFilter && groupFilter !== 'all') {
        const isTargeted = !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(groupFilter);
        if (!isTargeted) return;
      }

      p.questions.forEach(qUrl => {
        let slug = '';
        if (qUrl.includes('leetcode.com')) {
          const match = qUrl.match(/\/problems\/([a-zA-Z0-9-]+)/);
          if (match && match[1]) slug = match[1];
        } else {
          slug = qUrl;
        }
        if (!slug) return;

        const cacheEntry = (data.questionCache || []).find(c => c.titleSlug === slug || c.url === qUrl);
        const rawTitle = cacheEntry?.title || slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        const displayTitle = getFormattedProblemTitle(slug, rawTitle);

        cols.push({
          date: p.date,
          formattedDate: formatSheetDate(p.date),
          qUrl: cacheEntry?.url || qUrl,
          titleSlug: slug,
          rawTitle,
          displayTitle,
          difficulty: cacheEntry?.difficulty || 'Easy',
          groupIds: p.groupIds || []
        });
      });
    });

    return cols;
  };

  const REPORT_STUDENT_ORDER_BCA = [];

  const REPORT_STUDENT_ORDER_MCA = [];

  const getFilteredStudentsForReport = () => {
    const list = getFilteredStudents();
    const normalize = str => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const bcaOrderMap = new Map(REPORT_STUDENT_ORDER_BCA.map((name, idx) => [normalize(name), idx]));
    const mcaOrderMap = new Map(REPORT_STUDENT_ORDER_MCA.map((name, idx) => [normalize(name), idx]));

    const groupOrderMap = new Map((data.groups || []).map((g, idx) => [g._id, idx]));

    return [...list].sort((a, b) => {
      // Group by class/cohort first when viewing all
      const groupRankA = groupOrderMap.has(a.groupId) ? groupOrderMap.get(a.groupId) : 999;
      const groupRankB = groupOrderMap.has(b.groupId) ? groupOrderMap.get(b.groupId) : 999;
      if (groupRankA !== groupRankB) {
        return groupRankA - groupRankB;
      }

      const keyA = normalize(a.name);
      const keyB = normalize(b.name);

      const isMcaA = (a.groupName || '').toLowerCase().includes('mca') || mcaOrderMap.has(keyA);
      const isMcaB = (b.groupName || '').toLowerCase().includes('mca') || mcaOrderMap.has(keyB);

      const orderMapA = isMcaA ? mcaOrderMap : bcaOrderMap;
      const orderMapB = isMcaB ? mcaOrderMap : bcaOrderMap;

      const indexA = orderMapA.has(keyA) ? orderMapA.get(keyA) : 9999;
      const indexB = orderMapB.has(keyB) ? orderMapB.get(keyB) : 9999;

      if (indexA !== indexB) {
        return indexA - indexB;
      }
      return a.name.localeCompare(b.name);
    });
  };

  // Error view states
  const [errorCategoryFilter, setErrorCategoryFilter] = useState('all'); // all, 404, zero_solved, zero_assignments, invalid_url, sync_error
  const [errorGroupFilter, setErrorGroupFilter] = useState('all');
  const [errorSearchText, setErrorSearchText] = useState('');

  // Helper selectors
  const getAllStudents = () => {
    const students = [];
    data.groups.forEach(g => {
      g.students.forEach(s => {
        students.push({ ...s, groupId: g._id, groupName: g.groupName });
      });
    });
    return students;
  };

  const getFlaggedProfiles = () => {
    const students = getAllStudents();
    return students.map(s => {
      const isInvalidUrl = !s.leetcode || !s.leetcode.includes('leetcode.com') || s.errorType === 'INVALID_URL';
      const is404 = s.errorType === '404_NOT_FOUND' || (s.syncError && (s.syncError.includes('404') || s.syncError.includes('not found') || s.syncError.includes('Could not find')));
      const isZeroSolved = s.totalSolved === 0;
      
      const sProblems = getAllProblemUrlsAndDetails(s.groupId);
      const completedSet = new Set(s.completedProblems || []);
      const completedAssignedCount = sProblems.filter(p => completedSet.has(p.titleSlug)).length;
      const isZeroAssignments = sProblems.length > 0 && completedAssignedCount === 0;
      const isSyncError = s.lastSyncStatus === 'error' || Boolean(s.syncError);

      const flags = [];
      if (isInvalidUrl) flags.push({ type: 'invalid_url', label: 'Invalid Link Format', severity: 'danger' });
      if (is404) flags.push({ type: '404', label: '404 Page Error', severity: 'danger' });
      if (isZeroSolved) flags.push({ type: 'zero_solved', label: '0 Solved Problems', severity: 'warning' });
      if (isZeroAssignments) flags.push({ type: 'zero_assignments', label: '0% Assignment Progress', severity: 'info' });
      if (isSyncError && !is404 && !isInvalidUrl) flags.push({ type: 'sync_error', label: 'Sync Error', severity: 'purple' });

      return {
        ...s,
        flags,
        isFlagged: flags.length > 0,
        completedAssignedCount,
        totalAssignedCount: sProblems.length,
        errorMessageDetails: s.syncError || (is404 ? 'LeetCode profile page not found (404 Error)' : isZeroSolved ? 'Profile has 0 overall solved problems on LeetCode' : isZeroAssignments ? `0 out of ${sProblems.length} assigned target problems completed` : 'Profile flagged for review')
      };
    }).filter(s => s.isFlagged);
  };

  const getFilteredFlaggedProfiles = () => {
    let list = getFlaggedProfiles();

    if (errorCategoryFilter !== 'all') {
      list = list.filter(s => s.flags.some(f => f.type === errorCategoryFilter));
    }

    if (errorGroupFilter !== 'all') {
      list = list.filter(s => s.groupId === errorGroupFilter);
    }

    if (errorSearchText.trim()) {
      const q = errorSearchText.toLowerCase();
      list = list.filter(s => (
        s.name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.leetcode.toLowerCase().includes(q)
      ));
    }

    return list;
  };

  const getFilteredStudents = () => {
    let list = getAllStudents();
    
    // Group filter
    if (groupFilter !== 'all') {
      list = list.filter(s => s.groupId === groupFilter || s.groupName === groupFilter);
    }

    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(s => (
        s.name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q)
      ));
    }

    return list;
  };

  const getAllProblemUrlsAndDetails = (groupId = null) => {
    const slugs = new Set();
    const list = [];
    const cacheMap = new Map((data.questionCache || []).map(q => [q.titleSlug, q]));
    const cacheUrlMap = new Map((data.questionCache || []).map(q => [q.url, q]));

    data.problems.forEach(p => {
      if (!isProblemInDateRange(p.date)) return;

      // Filter by groupId if provided
      if (groupId) {
        const isTargeted = !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(groupId);
        if (!isTargeted) return;
      }

      p.questions.forEach(qUrl => {
        let slug = '';
        if (qUrl.includes('leetcode.com')) {
          const match = qUrl.match(/\/problems\/([a-zA-Z0-9-]+)/);
          if (match && match[1]) slug = match[1];
        } else {
          slug = qUrl;
        }

        if (slug && !slugs.has(slug)) {
          slugs.add(slug);
          const cached = cacheMap.get(slug) || cacheUrlMap.get(qUrl);
          list.push({
            title: cached?.title || slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
            titleSlug: slug,
            difficulty: cached?.difficulty || 'Easy',
            url: cached?.url || qUrl
          });
        }
      });
    });

    return list;
  };

  const isProblemInDateRange = (dateStr) => {
    if (dateFilter === 'all') return true;
    
    // Specific date exact match
    if (dateFilter !== 'today' && dateFilter !== 'yesterday' && dateFilter !== 'last7' && dateFilter !== 'last30' && dateFilter !== 'custom') {
      return dateStr === dateFilter;
    }

    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const check = new Date(date);
    check.setHours(0,0,0,0);

    if (dateFilter === 'today') {
      return check.getTime() === today.getTime();
    }
    if (dateFilter === 'yesterday') {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return check.getTime() === yesterday.getTime();
    }
    if (dateFilter === 'last7') {
      const boundary = new Date(today);
      boundary.setDate(boundary.getDate() - 7);
      return check.getTime() >= boundary.getTime();
    }
    if (dateFilter === 'last30') {
      const boundary = new Date(today);
      boundary.setDate(boundary.getDate() - 30);
      return check.getTime() >= boundary.getTime();
    }
    if (dateFilter === 'custom') {
      if (fromDate) {
        const from = new Date(fromDate);
        from.setHours(0,0,0,0);
        if (check.getTime() < from.getTime()) return false;
      }
      if (toDate) {
        const to = new Date(toDate);
        to.setHours(23,59,59,999);
        if (check.getTime() > to.getTime()) return false;
      }
      return true;
    }
    return true;
  };

  const getStatistics = () => {
    const students = getFilteredStudents();
    
    let totalProblemsAssigned = 0;
    let totalProblemsSolved = 0;
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let activeStudentsCount = 0;
    let totalPossibleAssignments = 0;

    students.forEach(s => {
      // Get target problems for this student's group
      const sProblems = getAllProblemUrlsAndDetails(s.groupId);
      totalPossibleAssignments += sProblems.length;
      
      const completedSet = new Set(s.completedProblems || []);
      let solvedForThisStudent = 0;

      sProblems.forEach(p => {
        if (completedSet.has(p.titleSlug)) {
          solvedForThisStudent++;
          if (p.difficulty === 'Easy') easySolved++;
          else if (p.difficulty === 'Medium') mediumSolved++;
          else if (p.difficulty === 'Hard') hardSolved++;
        }
      });

      totalProblemsSolved += solvedForThisStudent;
      if (solvedForThisStudent > 0 || s.totalSolved > 0) {
        activeStudentsCount++;
      }
    });
    
    // For general display in header stats (scoped to selected cohort if filtered)
    totalProblemsAssigned = getAllProblemUrlsAndDetails(groupFilter !== 'all' ? groupFilter : null).length;

    const completionRate = totalPossibleAssignments > 0
      ? Math.round((totalProblemsSolved / totalPossibleAssignments) * 100)
      : 0;

    return {
      totalStudents: students.length,
      totalProblemsAssigned,
      totalPossibleAssignments,
      totalProblemsSolved,
      easySolved,
      mediumSolved,
      hardSolved,
      completionRate,
      activeStudentsCount
    };
  };

  const stats = getStatistics();

  const sortedStudents = [...getFilteredStudents()].sort((a, b) => {
    const getCompletedCount = (user) => {
      const targetProblems = getAllProblemUrlsAndDetails(user.groupId);
      const completedSet = new Set(user.completedProblems || []);
      return targetProblems.filter(p => completedSet.has(p.titleSlug)).length;
    };

    let valA = a.name;
    let valB = b.name;

    if (sortField === 'completion') {
      valA = getCompletedCount(a);
      valB = getCompletedCount(b);
    } else if (sortField === 'solved') {
      valA = a.totalSolved || 0;
      valB = b.totalSolved || 0;
    }

    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const paginatedStudents = sortedStudents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  
  const totalPages = Math.ceil(sortedStudents.length / itemsPerPage);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
    setCurrentPage(1);
  };

  const renderCalendarHeatmap = (calendarStr) => {
    if (!calendarStr) return <p>No calendar activity loaded.</p>;
    try {
      const calendar = JSON.parse(calendarStr);
      const timestamps = Object.keys(calendar).map(Number).sort((a,b) => a - b);
      if (timestamps.length === 0) return <p>No activity recorded in the calendar.</p>;

      const today = new Date();
      const oneYearAgo = new Date();
      oneYearAgo.setDate(today.getDate() - 365);

      const activityMap = new Map();
      timestamps.forEach(ts => {
        const d = new Date(ts * 1000);
        const key = d.toISOString().split('T')[0];
        activityMap.set(key, calendar[ts]);
      });

      const weeks = [];
      let currentWeek = [];
      let checkDate = new Date(oneYearAgo);

      const dayOffset = checkDate.getDay();
      checkDate.setDate(checkDate.getDate() - dayOffset);

      for (let w = 0; w < 53; w++) {
        currentWeek = [];
        for (let d = 0; d < 7; d++) {
          const key = checkDate.toISOString().split('T')[0];
          const count = activityMap.get(key) || 0;
          
          let level = 0;
          if (count > 0 && count <= 2) level = 1;
          else if (count > 2 && count <= 4) level = 2;
          else if (count > 4 && count <= 6) level = 3;
          else if (count > 6) level = 4;

          currentWeek.push({
            dateStr: key,
            count,
            level
          });
          checkDate.setDate(checkDate.getDate() + 1);
        }
        weeks.push(currentWeek);
      }

      return (
        <div className="heatmap-wrapper">
          <div className="heatmap-grid">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="heatmap-week">
                {week.map((day, dIdx) => (
                  <div 
                    key={dIdx} 
                    className={`heatmap-cell level-${day.level}`} 
                    title={`${day.count} submission(s) on ${day.dateStr}`}
                  ></div>
                ))}
              </div>
            ))}
          </div>
        </div>
      );
    } catch (err) {
      console.error(err);
      return <p>Failed to parse contribution calendar.</p>;
    }
  };

  return (
    <div className="app-layout">
      {/* COLLAPSIBLE SIDEBAR MENU */}
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-logo">
          <img src={logo} className="logo-icon logo-img" alt="VAJZS Logo" style={{ width: '72px', height: '72px', objectFit: 'contain', filter: 'drop-shadow(0 0 10px var(--accent-glow-strong))' }} />
          <span style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '0.05em' }}>VAJZS</span>
        </div>

        <nav className="sidebar-menu">
          <button 
            className={`sidebar-item ${currentView === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setCurrentView('dashboard'); setSelectedStudent(null); }}
          >
            <BarChart2 size={16} />
            <span>Dashboard</span>
          </button>

          <button 
            className={`sidebar-item ${currentView === 'groups' ? 'active' : ''}`}
            onClick={() => { setCurrentView('groups'); setSelectedStudent(null); }}
          >
            <Users size={16} />
            <span>Groups</span>
          </button>
          
          {currentView === 'groups' && data.groups.map(g => (
            <div key={g._id} className="sidebar-sub-menu">
              <button 
                className={`sidebar-sub-item ${groupFilter === g._id ? 'active' : ''}`}
                onClick={() => setGroupFilter(g._id)}
              >
                <span>• {g.groupName}</span>
                <span style={{ fontSize: '0.7rem', opacity: 0.6, marginLeft: 'auto' }}>({g.students.length})</span>
              </button>
            </div>
          ))}

          <button 
            className={`sidebar-item ${currentView === 'problems' ? 'active' : ''}`}
            onClick={() => { setCurrentView('problems'); setSelectedStudent(null); }}
          >
            <BookOpen size={16} />
            <span>Problems</span>
          </button>

          <button 
            className={`sidebar-item ${currentView === 'report' ? 'active' : ''}`}
            onClick={() => { setCurrentView('report'); setSelectedStudent(null); }}
          >
            <FileSpreadsheet size={16} />
            <span>Report</span>
          </button>

          <button 
            className={`sidebar-item ${currentView === 'notifications' ? 'active' : ''}`}
            onClick={() => { setCurrentView('notifications'); setSelectedStudent(null); }}
          >
            <Bell size={16} />
            <span>Notifications</span>
          </button>

          <button 
            className={`sidebar-item ${currentView === 'errors' ? 'active' : ''}`}
            onClick={() => { setCurrentView('errors'); setSelectedStudent(null); }}
          >
            <AlertTriangle size={16} />
            <span>Errors</span>
            {getFlaggedProfiles().length > 0 && (
              <span className="sidebar-badge-error">{getFlaggedProfiles().length}</span>
            )}
          </button>

          <button 
            className={`sidebar-item ${currentView === 'settings' ? 'active' : ''}`}
            onClick={() => { setCurrentView('settings'); setSelectedStudent(null); }}
          >
            <Settings size={16} />
            <span>Settings</span>
          </button>
        </nav>

        <div style={{ marginTop: 'auto', fontSize: '0.75rem', opacity: 0.6, padding: '0 0.5rem' }}>
          <span>Version 1.2.0</span>
        </div>
      </aside>

      {/* FLOATING SIDEBAR HAMBURGER TOGGLE */}
      <button 
        className="sidebar-toggle-btn"
        onClick={() => setSidebarCollapsed(prev => !prev)}
        title={sidebarCollapsed ? 'Show Sidebar' : 'Collapse Sidebar'}
      >
        <Menu size={20} />
      </button>

      {/* MAIN CONTAINER */}
      <main className="main-content">
        
        {/* HEADER AREA */}
        <header className="app-header" style={{ position: 'relative', marginBottom: '1.5rem' }}>
          <div>
            <h1 className="app-logo" style={{ fontSize: '1.75rem', paddingBottom: '0.25rem' }}>
              {currentView === 'dashboard' && (
                <span className="vajzs-glowing-title">VAJZS</span>
              )}
              {currentView === 'groups' && 'Cohort Groups'}
              {currentView === 'problems' && 'Date-wise Assignments'}
              {currentView === 'report' && 'Assignment Progress Report'}
              {currentView === 'notifications' && 'Activity Alerts'}
              {currentView === 'errors' && 'Error Logs & Flagged Profiles'}
              {currentView === 'settings' && 'System Configuration'}
              {currentView === 'student-details' && `Student Portfolio: ${selectedStudent?.name}`}
            </h1>
            <p className="app-subtitle">
              {currentView === 'dashboard' && 'Performance tracking & solved statistics across all batches'}
              {currentView === 'groups' && 'Add batches, allocate profiles, and review team sizes'}
              {currentView === 'problems' && 'Schedule and manage programming assignments date-wise'}
              {currentView === 'report' && 'Spreadsheet matrix view of student problem completions and pending assignments'}
              {currentView === 'notifications' && 'Identify students with pending assignments or celebrate 100% completions'}
              {currentView === 'errors' && 'Detect 404 missing pages, 0-solved accounts, 0% completion rates, and broken profile links'}
              {currentView === 'settings' && 'Toggle themes, verify data queues and check logs'}
              {currentView === 'student-details' && `LeetCode analytics, streaks, calendar activity, and checklist status`}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', background: 'rgba(255, 255, 255, 0.03)', padding: '6px 12px', borderRadius: '24px', border: '1px solid var(--glass-border)', boxShadow: '0 4px 10px rgba(0, 0, 0, 0.1)', flexWrap: 'wrap', maxWidth: '440px', justifyContent: 'center' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, opacity: 0.8, color: 'var(--text-secondary)', marginRight: '4px' }}>Theme</span>
              {/* Cyber Red & Pitch Black Theme (from reference image) */}
              <button 
                className={`theme-dot ${(theme === 'theme-cyber-red' || theme === 'theme-red-black') ? 'active' : ''}`}
                style={{ 
                  width: '18px', 
                  height: '18px', 
                  borderRadius: '50%', 
                  background: 'linear-gradient(135deg, #ff1744 50%, #07060a 50%)', 
                  border: (theme === 'theme-cyber-red' || theme === 'theme-red-black') ? '2px solid #ff1744' : '1px solid rgba(255, 23, 68, 0.5)', 
                  cursor: 'pointer', 
                  padding: 0, 
                  outline: 'none', 
                  transition: 'transform 0.2s, box-shadow 0.2s', 
                  transform: (theme === 'theme-cyber-red' || theme === 'theme-red-black') ? 'scale(1.25)' : 'scale(1)', 
                  boxShadow: (theme === 'theme-cyber-red' || theme === 'theme-red-black') ? '0 0 10px #ff1744, 0 0 4px #ff1744' : '0 0 4px rgba(255, 23, 68, 0.35)' 
                }}
                onClick={() => setTheme('theme-cyber-red')}
                title="Cyber Red & Black (HUD Gamer Theme)"
              />
              <button 
                className={`theme-dot ${theme === 'theme-pink-blue' ? 'active' : ''}`}
                style={{ width: '18px', height: '18px', borderRadius: '50%', background: '#ff2e88', border: theme === 'theme-pink-blue' ? '2px solid white' : '1px solid rgba(255, 255, 255, 0.2)', cursor: 'pointer', padding: 0, outline: 'none', transition: 'transform 0.2s', transform: theme === 'theme-pink-blue' ? 'scale(1.2)' : 'scale(1)', boxShadow: theme === 'theme-pink-blue' ? '0 0 8px #ff2e88' : 'none' }}
                onClick={() => setTheme('theme-pink-blue')}
                title="Hot Pink + Electric Blue"
              />
              <button 
                className={`theme-dot ${theme === 'theme-lavender-lime' ? 'active' : ''}`}
                style={{ width: '18px', height: '18px', borderRadius: '50%', background: '#a855f7', border: theme === 'theme-lavender-lime' ? '2px solid white' : '1px solid rgba(255, 255, 255, 0.2)', cursor: 'pointer', padding: 0, outline: 'none', transition: 'transform 0.2s', transform: theme === 'theme-lavender-lime' ? 'scale(1.2)' : 'scale(1)', boxShadow: theme === 'theme-lavender-lime' ? '0 0 8px #a855f7' : 'none' }}
                onClick={() => setTheme('theme-lavender-lime')}
                title="Lavender + Lime"
              />
              <button 
                className={`theme-dot ${theme === 'theme-crimson-cyan' ? 'active' : ''}`}
                style={{ width: '18px', height: '18px', borderRadius: '50%', background: '#e11d48', border: theme === 'theme-crimson-cyan' ? '2px solid white' : '1px solid rgba(255, 255, 255, 0.2)', cursor: 'pointer', padding: 0, outline: 'none', transition: 'transform 0.2s', transform: theme === 'theme-crimson-cyan' ? 'scale(1.2)' : 'scale(1)', boxShadow: theme === 'theme-crimson-cyan' ? '0 0 8px #e11d48' : 'none' }}
                onClick={() => setTheme('theme-crimson-cyan')}
                title="Crimson + Bright Cyan"
              />
              <button 
                className={`theme-dot ${theme === 'theme-neon-cyan' ? 'active' : ''}`}
                style={{ width: '18px', height: '18px', borderRadius: '50%', background: '#8dff2f', border: theme === 'theme-neon-cyan' ? '2px solid white' : '1px solid rgba(0, 0, 0, 0.2)', cursor: 'pointer', padding: 0, outline: 'none', transition: 'transform 0.2s', transform: theme === 'theme-neon-cyan' ? 'scale(1.2)' : 'scale(1)', boxShadow: theme === 'theme-neon-cyan' ? '0 0 8px #8dff2f' : 'none' }}
                onClick={() => setTheme('theme-neon-cyan')}
                title="Neon Green + Cyan"
              />
              <button 
                className={`theme-dot ${theme === 'theme-bubblegum-sky' ? 'active' : ''}`}
                style={{ width: '18px', height: '18px', borderRadius: '50%', background: '#ff4fa3', border: theme === 'theme-bubblegum-sky' ? '2px solid white' : '1px solid rgba(0, 0, 0, 0.2)', cursor: 'pointer', padding: 0, outline: 'none', transition: 'transform 0.2s', transform: theme === 'theme-bubblegum-sky' ? 'scale(1.2)' : 'scale(1)', boxShadow: theme === 'theme-bubblegum-sky' ? '0 0 8px #ff4fa3' : 'none' }}
                onClick={() => setTheme('theme-bubblegum-sky')}
                title="Bubblegum + Sky Blue"
              />
              {/* 6th Theme Button - Cycles through custom themes 1 to 4 */}
              <button 
                className={`theme-dot ${['theme-yellow-blue', 'theme-orange-cyan', 'theme-purple-lime-pink', 'theme-pink-orange-teal'].includes(theme) ? 'active' : ''}`}
                style={{ 
                  width: '18px', 
                  height: '18px', 
                  borderRadius: '50%', 
                  background: theme === 'theme-orange-cyan' 
                    ? 'linear-gradient(135deg, #FF6B00 50%, #00D9FF 50%)' 
                    : theme === 'theme-purple-lime-pink' 
                    ? 'linear-gradient(135deg, #8B5CF6 50%, #B8F500 50%)' 
                    : theme === 'theme-pink-orange-teal' 
                    ? 'linear-gradient(135deg, #FF4FA3 50%, #FF7A00 50%)' 
                    : 'linear-gradient(135deg, #FFD60A 50%, #007AFF 50%)', 
                  border: ['theme-yellow-blue', 'theme-orange-cyan', 'theme-purple-lime-pink', 'theme-pink-orange-teal'].includes(theme) ? '2px solid #000000' : '1px solid rgba(0, 0, 0, 0.2)', 
                  cursor: 'pointer', 
                  padding: 0, 
                  outline: 'none', 
                  transition: 'transform 0.2s', 
                  transform: ['theme-yellow-blue', 'theme-orange-cyan', 'theme-purple-lime-pink', 'theme-pink-orange-teal'].includes(theme) ? 'scale(1.25)' : 'scale(1)', 
                  boxShadow: ['theme-yellow-blue', 'theme-orange-cyan', 'theme-purple-lime-pink', 'theme-pink-orange-teal'].includes(theme) ? '0 0 8px rgba(0, 0, 0, 0.4)' : 'none' 
                }}
                onClick={() => {
                  const customList = ['theme-yellow-blue', 'theme-orange-cyan', 'theme-purple-lime-pink', 'theme-pink-orange-teal'];
                  const idx = customList.indexOf(theme);
                  const nextTheme = customList[(idx + 1) % customList.length];
                  setTheme(nextTheme);
                }}
                title="6th Theme Button: Click repeatedly to cycle through Theme 1 ➔ Theme 2 ➔ Theme 3 ➔ Theme 4 ➔ Theme 1..."
              />
            </div>

            <button 
              className="btn btn-primary" 
              onClick={handleSyncAll}
              disabled={syncStatus.status === 'running' || loading}
            >
              <RefreshCw className={syncStatus.status === 'running' ? 'spinner' : ''} size={15} />
              <span>{syncStatus.status === 'running' ? 'Syncing...' : 'Sync All'}</span>
            </button>
          </div>
        </header>

        {/* BACKGROUND SYNC STATUS BANNER */}
        {syncStatus.status === 'running' && (
          <div className="glass sync-banner" style={{ marginBottom: '1.5rem' }}>
            <div className="sync-status-info">
              <RefreshCw className="spinner" size={18} />
              <div>
                <strong>Running Sequential Background Scraping</strong>
                <span className="sync-progress-text" style={{ fontSize: '0.8rem' }}>Querying LeetCode GraphQL endpoints with delays to prevent rate limits.</span>
              </div>
            </div>
            <div className="sync-progress-container" style={{ width: '100%', maxWidth: '360px' }}>
              <div className="sync-progress-bar" style={{ height: '6px' }}>
                <div 
                  className="sync-progress-fill" 
                  style={{ width: `${syncStatus.total > 0 ? (syncStatus.progress / syncStatus.total) * 100 : 0}%`, height: '100%' }}
                ></div>
              </div>
              <div className="sync-progress-text" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                <span>Progress: {syncStatus.progress} / {syncStatus.total} students</span>
                <span>{Math.round((syncStatus.progress / (syncStatus.total || 1)) * 100)}%</span>
              </div>
            </div>
          </div>
        )}

        {/* LOADING SKELETON */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="glass skeleton-loader" style={{ height: '140px', width: '100%' }}></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
              <div className="glass skeleton-loader" style={{ height: '240px' }}></div>
              <div className="glass skeleton-loader" style={{ height: '240px' }}></div>
            </div>
          </div>
        ) : (
          <div className="view-fade-enter-active">
            
            {/* VIEW: DASHBOARD */}
            {currentView === 'dashboard' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                
                {/* FILTER CONTROLS BAR */}
                <section className="control-panel glass" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px', position: 'relative', zIndex: 10 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center', width: '100%' }}>
                    
                    {/* Search */}
                    <div className="search-input-wrapper" style={{ flex: 1, minWidth: '220px' }}>
                      <Search className="search-icon" size={16} />
                      <input 
                        type="text" 
                        className="search-input" 
                        placeholder="Search student by name or profile..." 
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>

                    {/* Group selector */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Cohort filter</label>
                      <select 
                        className="select-filter"
                        style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit' }}
                        value={groupFilter}
                        onChange={(e) => setGroupFilter(e.target.value)}
                      >
                        {data.groups.map(g => (
                          <option key={g._id} value={g._id}>{g.groupName}</option>
                        ))}
                      </select>
                    </div>

                    {/* Date filter selector */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Assign Date</label>
                      <select 
                        className="select-filter"
                        style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit' }}
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                      >
                        <option value="all">All Dates</option>
                        {data.problems
                          .map(p => p.date)
                          .filter((value, index, self) => self.indexOf(value) === index)
                          .sort((a, b) => new Date(b) - new Date(a))
                          .map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))
                        }
                        <option value="today">Today</option>
                        <option value="yesterday">Yesterday</option>
                        <option value="last7">Last 7 Days</option>
                        <option value="last30">Last 30 Days</option>
                        <option value="custom">Custom Range</option>
                      </select>
                    </div>

                    {/* Rank/Sort By Selector */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Rank/Sort By</label>
                      <select 
                        className="select-filter"
                        style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit' }}
                        value={sortField}
                        onChange={(e) => {
                          setSortField(e.target.value);
                          setSortOrder(e.target.value === 'name' ? 'asc' : 'desc');
                          setCurrentPage(1);
                        }}
                      >
                        <option value="completion">Assignment Completion %</option>
                        <option value="solved">Total Solved on LeetCode</option>
                        <option value="name">Alphabetical Name</option>
                      </select>
                    </div>

                    {/* Custom Date boundaries */}
                    {dateFilter === 'custom' && (
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input 
                          type="date" 
                          style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                          value={fromDate} 
                          onChange={(e) => setFromDate(e.target.value)} 
                        />
                        <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>to</span>
                        <input 
                          type="date" 
                          style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                          value={toDate} 
                          onChange={(e) => setToDate(e.target.value)} 
                        />
                      </div>
                    )}

                    <div style={{ position: 'relative', marginLeft: 'auto' }}>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '0.6rem 1.2rem', gap: '0.5rem' }}
                        onClick={() => setShowExportDropdown(!showExportDropdown)}
                      >
                        <Download size={15} />
                        <span>Export Report</span>
                        <ChevronDown size={14} style={{ transform: showExportDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                      </button>
                      
                      {showExportDropdown && (
                        <div 
                          className="glass" 
                          style={{ 
                            position: 'absolute', 
                            right: 0, 
                            top: '115%', 
                            zIndex: 100, 
                            minWidth: '240px', 
                            padding: '0.5rem', 
                            borderRadius: '12px',
                            boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.25rem',
                            animation: 'slideDown 0.2s ease-out'
                          }}
                        >
                          <button 
                            className="btn btn-secondary" 
                            style={{ 
                              justifyContent: 'flex-start', 
                              padding: '0.6rem 1rem', 
                              width: '100%', 
                              border: 'none', 
                              background: 'transparent',
                              borderRadius: '8px',
                              textAlign: 'left'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                            }}
                            onClick={() => {
                              handleExportCSV();
                              setShowExportDropdown(false);
                            }}
                          >
                            <span>Matrix Grid Report</span>
                          </button>
                          <button 
                            className="btn btn-secondary" 
                            style={{ 
                              justifyContent: 'flex-start', 
                              padding: '0.6rem 1rem', 
                              width: '100%', 
                              border: 'none', 
                              background: 'transparent',
                              borderRadius: '8px',
                              textAlign: 'left'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                            }}
                            onClick={() => {
                              handleExportDailyCSV();
                              setShowExportDropdown(false);
                            }}
                          >
                            <span>Daily Detailed Report</span>
                          </button>
                          <button 
                            className="btn btn-secondary" 
                            style={{ 
                              justifyContent: 'flex-start', 
                              padding: '0.6rem 1rem', 
                              width: '100%', 
                              border: 'none', 
                              background: 'transparent',
                              borderRadius: '8px',
                              textAlign: 'left'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'transparent';
                            }}
                            onClick={() => {
                              handleExportPendingCSV();
                              setShowExportDropdown(false);
                            }}
                          >
                            <span>Pending Questions Report</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </section>


                {/* GRAPHIC CHARTS GRID (SVG) */}
                {stats.totalStudents > 0 && stats.totalProblemsAssigned > 0 ? (
                  <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                    
                    {/* Donut solved targets */}
                    <div className="glass chart-container-card">
                      <h2 className="overview-card-title" style={{ fontSize: '0.95rem', display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <BarChart2 size={16} />
                        <span>Completion Rate Distribution</span>
                      </h2>
                      <div className="svg-chart-wrapper">
                        <svg viewBox="0 0 200 200" width="160" height="160">
                          <circle cx="100" cy="100" r="70" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="15" />
                          <circle 
                            cx="100" 
                            cy="100" 
                            r="70" 
                            fill="none" 
                            stroke="var(--accent-indigo)" 
                            strokeWidth="15" 
                            strokeDasharray={439.8}
                            strokeDashoffset={439.8 - (439.8 * stats.completionRate) / 100}
                            strokeLinecap="round"
                            transform="rotate(-90 100 100)"
                            style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                          />
                          <text x="100" y="105" textAnchor="middle" fill="currentColor" fontSize="26" fontWeight="800">
                            {stats.completionRate}%
                          </text>
                          <text x="100" y="125" textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontWeight="600">
                            TARGETS SOLVED
                          </text>
                        </svg>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: '0.8rem', marginTop: '0.5rem', opacity: 0.8 }}>
                        <span>Solved: <strong>{stats.totalProblemsSolved}</strong> / {stats.totalPossibleAssignments}</span>
                        <span>Remaining: <strong>{Math.max(0, stats.totalPossibleAssignments - stats.totalProblemsSolved)}</strong></span>
                      </div>
                    </div>

                    {/* Stacked bar difficulty solved */}
                    <div className="glass chart-container-card" style={{ background: 'var(--accent-indigo)', border: 'none', boxShadow: '0 8px 32px var(--accent-glow-strong)' }}>
                      <h2 className="overview-card-title" style={{ fontSize: '0.95rem', display: 'flex', gap: '8px', alignItems: 'center', color: '#fff' }}>
                        <Award size={16} />
                        <span>Difficulty Breakdown (Solved count)</span>
                      </h2>
                      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, gap: '1.25rem', padding: '0 0.5rem' }}>
                        
                        {/* Easy bar */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, paddingBottom: '0.35rem', color: '#fff' }}>
                            <span>Easy Problems</span>
                            <span>{stats.easySolved} solved</span>
                          </div>
                          <div style={{ height: '8px', background: 'rgba(255,255,255,0.25)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: '#15803d', borderRadius: '4px', width: `${stats.totalProblemsSolved > 0 ? (stats.easySolved / stats.totalProblemsSolved) * 100 : 0}%` }}></div>
                          </div>
                        </div>

                        {/* Medium bar */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, paddingBottom: '0.35rem', color: '#fff' }}>
                            <span>Medium Problems</span>
                            <span>{stats.mediumSolved} solved</span>
                          </div>
                          <div style={{ height: '8px', background: 'rgba(255,255,255,0.25)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: '#ea580c', borderRadius: '4px', width: `${stats.totalProblemsSolved > 0 ? (stats.mediumSolved / stats.totalProblemsSolved) * 100 : 0}%` }}></div>
                          </div>
                        </div>

                        {/* Hard bar */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, paddingBottom: '0.35rem', color: '#fff' }}>
                            <span>Hard Problems</span>
                            <span>{stats.hardSolved} solved</span>
                          </div>
                          <div style={{ height: '8px', background: 'rgba(255,255,255,0.25)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: '#991b1b', borderRadius: '4px', width: `${stats.totalProblemsSolved > 0 ? (stats.hardSolved / stats.totalProblemsSolved) * 100 : 0}%` }}></div>
                          </div>
                        </div>

                      </div>
                    </div>

                    {/* Monthly Submission Activity Bar Chart */}
                    {(() => {
                      // Aggregate submissionCalendar from filtered students into monthly totals
                      const monthlyMap = {};
                      getFilteredStudents().forEach(s => {
                        let cal = {};
                        try { cal = JSON.parse(s.submissionCalendar || '{}'); } catch(e) {}
                        Object.entries(cal).forEach(([ts, count]) => {
                          const d = new Date(parseInt(ts) * 1000);
                          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                          monthlyMap[key] = (monthlyMap[key] || 0) + count;
                        });
                      });

                      // Keep only last 6 months up to current month
                      const now = new Date();
                      const last6Keys = Array.from({ length: 6 }, (_, i) => {
                        const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
                        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                      });
                      const sortedMonths = last6Keys;
                      const SHORT_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
                      const maxVal = Math.max(...sortedMonths.map(k => monthlyMap[k] || 0), 1);

                      // Chart dimensions
                      const svgW = 300, svgH = 130;
                      const padL = 36, padR = 8, padT = 8, padB = 32;
                      const chartW = svgW - padL - padR;
                      const chartH = svgH - padT - padB;
                      const n = sortedMonths.length;
                      const barW = n > 0 ? Math.min(20, (chartW / n) * 0.55) : 14;
                      const gap = n > 0 ? chartW / n : chartW;

                      // Y-axis gridlines & labels
                      const yTicks = 4;
                      const yGridLines = Array.from({ length: yTicks + 1 }, (_, i) => {
                        const val = Math.round((maxVal / yTicks) * i);
                        const y = padT + chartH - (i / yTicks) * chartH;
                        return { val, y };
                      });

                      return (
                        <div className="glass chart-container-card">
                          <h2 className="overview-card-title" style={{ fontSize: '0.95rem', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <BarChart2 size={16} />
                            <span>Monthly Submission Activity</span>
                          </h2>
                          {sortedMonths.every(k => !monthlyMap[k]) ? (
                            <div style={{ textAlign: 'center', padding: '2rem', opacity: 0.5, fontSize: '0.85rem' }}>
                              No submission data available yet. Sync profiles to populate.
                            </div>
                          ) : (
                            <div style={{ width: '100%', overflowX: 'auto' }}>
                              <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                                <defs>
                                  <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="var(--accent-indigo)" stopOpacity="1" />
                                    <stop offset="100%" stopColor="var(--accent-indigo)" stopOpacity="0.5" />
                                  </linearGradient>
                                </defs>

                                {/* Grid lines + Y labels */}
                                {yGridLines.map(({ val, y }) => (
                                  <g key={y}>
                                    <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="var(--text-muted)" strokeOpacity="0.3" strokeWidth="1" />
                                    <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="9" fill="var(--text-secondary)">
                                      {val >= 1000 ? `${(val/1000).toFixed(1)}k` : val}
                                    </text>
                                  </g>
                                ))}

                                {/* Bars */}
                                {sortedMonths.map((month, i) => {
                                  const val = monthlyMap[month] || 0;
                                  const barH = (val / maxVal) * chartH;
                                  const x = padL + i * gap + gap / 2 - barW / 2;
                                  const y = padT + chartH - barH;
                                  const isLast = i === sortedMonths.length - 1;
                                  return (
                                    <g key={month}>
                                      <rect
                                        x={x} y={y} width={barW} height={barH}
                                        fill="url(#barGrad)"
                                        rx="3" ry="3"
                                        opacity={isLast ? 1 : 0.75}
                                      />
                                      {/* X label — short month name */}
                                      <text
                                        x={x + barW / 2}
                                        y={padT + chartH + 14}
                                        textAnchor="middle"
                                        fontSize="9"
                                        fontWeight="600"
                                        fill="var(--text-secondary)"
                                      >
                                        {SHORT_MONTHS[parseInt(month.split('-')[1]) - 1]}
                                      </text>
                                      {/* Value label on top of bar (only if bar is tall enough) */}
                                      {barH > 14 && (
                                        <text x={x + barW / 2} y={y - 3} textAnchor="middle" fontSize="8" fill="var(--text-secondary)">
                                          {val}
                                        </text>
                                      )}
                                    </g>
                                  );
                                })}

                                {/* Baseline */}
                                <line x1={padL} y1={padT + chartH} x2={svgW - padR} y2={padT + chartH} stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
                              </svg>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  </section>
                ) : null}

                {/* ANIMATED STATISTICS GRID CARDS */}
                <section className="stats-grid">
                  <div className="glass stat-card">
                    <div className="stat-icon-wrapper"><Users size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.totalStudents}</span>
                      <span className="stat-label">Total Students</span>
                    </div>
                  </div>

                  <div className="glass stat-card">
                    <div className="stat-icon-wrapper"><BookOpen size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.totalProblemsAssigned}</span>
                      <span className="stat-label">Problems Assigned</span>
                    </div>
                  </div>

                  <div className="glass stat-card emerald">
                    <div className="stat-icon-wrapper"><CheckCircle2 size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.totalProblemsSolved}</span>
                      <span className="stat-label">Total Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card emerald">
                    <div className="stat-icon-wrapper"><Award size={20} style={{ color: 'var(--accent-emerald)' }} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.easySolved}</span>
                      <span className="stat-label">Easy Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card amber">
                    <div className="stat-icon-wrapper"><Award size={20} style={{ color: 'var(--accent-amber)' }} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.mediumSolved}</span>
                      <span className="stat-label">Medium Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card rose">
                    <div className="stat-icon-wrapper"><Award size={20} style={{ color: 'var(--accent-rose)' }} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.hardSolved}</span>
                      <span className="stat-label">Hard Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card">
                    <div className="stat-icon-wrapper"><Award size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.completionRate}%</span>
                      <span className="stat-label">Completion %</span>
                    </div>
                  </div>

                  <div className="glass stat-card">
                    <div className="stat-icon-wrapper"><Users size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{stats.activeStudentsCount}</span>
                      <span className="stat-label">Active Students</span>
                    </div>
                  </div>
                </section>

                {/* COMPARISON STUDENTS TABLE */}
                <section className="dashboard-table-container glass" style={{ borderRadius: '16px', overflow: 'hidden' }}>
                  {sortedStudents.length === 0 ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      <AlertCircle size={36} style={{ opacity: 0.5, marginBottom: '0.75rem' }} />
                      <p>No students match the current filters or search query.</p>
                    </div>
                  ) : (
                    <>
                      <table className="dashboard-table">
                        <thead>
                          <tr>
                            <th style={{ cursor: 'pointer' }} onClick={() => handleSort('name')}>
                              Student Name {sortField === 'name' && (sortOrder === 'asc' ? '▲' : '▼')}
                            </th>
                            <th>Cohort</th>
                            <th style={{ cursor: 'pointer' }} onClick={() => handleSort('solved')}>
                              LeetCode Solved {sortField === 'solved' && (sortOrder === 'asc' ? '▲' : '▼')}
                            </th>
                            <th style={{ cursor: 'pointer' }} onClick={() => handleSort('completion')}>
                              Assign Completion {sortField === 'completion' && (sortOrder === 'asc' ? '▲' : '▼')}
                            </th>
                            <th style={{ cursor: 'pointer' }} onClick={() => handleSort('completion')}>
                              Completion % {sortField === 'completion' && (sortOrder === 'asc' ? '▲' : '▼')}
                            </th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedStudents.map((s, index) => {
                            const isExpanded = !!expandedUsers[s.username];
                            const targetProblems = getAllProblemUrlsAndDetails(s.groupId);
                            const completedCount = s.completedProblems ? s.completedProblems.filter(slug => targetProblems.some(p => p.titleSlug === slug)).length : 0;
                            const totalTarget = targetProblems.length;
                            const completionPct = totalTarget > 0 ? Math.round((completedCount / totalTarget) * 100) : 0;
                            
                            const attemptedCount = targetProblems.filter(p => {
                              const isDone = (s.completedProblems || []).includes(p.titleSlug);
                              if (isDone) return false;
                              const statusDetail = (s.assignedProblemStatus || []).find(item => item.titleSlug === p.titleSlug);
                              return statusDetail && statusDetail.status === 'Attempted';
                            }).length;

                            const globalRank = index + 1 + (currentPage - 1) * itemsPerPage;

                            return (
                              <React.Fragment key={s.username}>
                                <tr className={isExpanded ? 'expanded' : ''} style={{ cursor: 'pointer' }} onClick={() => { setSelectedStudent(s); setCurrentView('student-details'); }}>
                                  
                                  {/* Student Name */}
                                  <td>
                                    <div className="user-info-cell" onClick={(e) => e.stopPropagation()}>
                                      <span className="medal-badge">
                                        {globalRank === 1 && '🥇'}
                                        {globalRank === 2 && '🥈'}
                                        {globalRank === 3 && '🥉'}
                                        {globalRank > 3 && <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>#{globalRank}</span>}
                                      </span>
                                      <div 
                                        className="user-avatar-initial"
                                        onClick={() => { setSelectedStudent(s); setCurrentView('student-details'); }}
                                        style={{ cursor: 'pointer' }}
                                      >
                                        {s.avatar ? (
                                          <img src={s.avatar} alt={s.name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                                        ) : (
                                          s.name[0].toUpperCase()
                                        )}
                                      </div>
                                      <div>
                                        <a 
                                          href="#"
                                          onClick={(e) => { e.preventDefault(); setSelectedStudent(s); setCurrentView('student-details'); }}
                                          style={{ fontWeight: 600, color: 'inherit', textDecoration: 'none' }}
                                        >
                                          {s.name}
                                        </a>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                                          @{s.username}
                                        </div>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Group */}
                                  <td><span className="badge-row-tag attempted" style={{ fontSize: '0.8rem' }}>{s.groupName}</span></td>

                                  {/* LeetCode stats */}
                                  <td>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                      <span style={{ fontWeight: 600 }}>{s.totalSolved} solved</span>
                                      <div className="lc-difficulty-split" style={{ fontSize: '0.75rem' }}>
                                        <span className="lc-diff-easy">{s.easySolved}E</span>
                                        <span className="lc-diff-med">{s.mediumSolved}M</span>
                                        <span className="lc-diff-hard">{s.hardSolved}H</span>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Completed / Total targets */}
                                  <td>
                                    {totalTarget === 0 ? (
                                      <span className="progress-pill pending" style={{ background: 'rgba(255,255,255,0.03)', color: 'var(--text-muted)' }}>
                                        No Targets
                                      </span>
                                    ) : completedCount === totalTarget ? (
                                      <span className="progress-pill completed">
                                        All Solved
                                      </span>
                                    ) : (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                        <span style={{ fontWeight: 600 }}>{completedCount} / {totalTarget} Solved</span>
                                        {attemptedCount > 0 && (
                                          <span className="badge-row-tag attempted" style={{ fontSize: '0.7rem', padding: '2px 6px', width: 'fit-content' }}>
                                            ⚠️ {attemptedCount} Attempted
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </td>

                                  {/* Completion rate bar */}
                                  <td>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', width: '110px' }}>
                                      <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{completionPct}%</span>
                                      <div style={{ height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                                        <div 
                                          style={{ 
                                            height: '100%', 
                                            background: completedCount === totalTarget && totalTarget > 0 ? 'var(--accent-emerald)' : 'var(--accent-indigo)', 
                                            width: `${completionPct}%`,
                                            borderRadius: '2px'
                                          }}
                                        ></div>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Actions */}
                                  <td>
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }} onClick={e => e.stopPropagation()}>
                                      <button 
                                        className="btn btn-secondary" 
                                        style={{ padding: '0.35rem 0.6rem' }}
                                        onClick={() => handleSyncSingleStudent(s.username)}
                                        title="Synchronize stats immediately"
                                      >
                                        <RefreshCw size={12} />
                                      </button>
                                      
                                      <button 
                                        className={`expand-btn ${isExpanded ? 'rotated' : ''}`}
                                        onClick={() => toggleExpand(s.username)}
                                        title="Inspect checklist"
                                      >
                                        <ChevronDown size={16} />
                                      </button>
                                    </div>
                                  </td>

                                </tr>

                                {/* EXPANDED DETAILS CHECKLIST */}
                                {isExpanded && (
                                  <tr onClick={e => e.stopPropagation()}>
                                    <td colSpan="6" className="details-row-cell">
                                      <div className="user-expanded-details" style={{ margin: '0.5rem 1rem' }}>
                                        
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                          <strong style={{ fontSize: '0.85rem' }}>Assigned Problems Checklist ({completedCount} / {totalTarget} done)</strong>
                                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            <button 
                                              className="btn btn-secondary" 
                                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                              onClick={() => handleToggleAllCompletion(s.username, true)}
                                              disabled={completedCount === totalTarget}
                                            >
                                              Mark All Solved
                                            </button>
                                            <button 
                                              className="btn btn-secondary" 
                                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                              onClick={() => handleToggleAllCompletion(s.username, false)}
                                              disabled={completedCount === 0}
                                            >
                                              Mark All Pending
                                            </button>
                                          </div>
                                        </div>

                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                          {targetProblems.map(p => {
                                            const isDone = (s.completedProblems || []).includes(p.titleSlug);
                                            return (
                                              <div key={p.titleSlug} className={`question-tag ${isDone ? 'completed' : 'pending'}`} style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <button 
                                                  className={`toggle-status-btn ${isDone ? 'completed' : 'pending'}`}
                                                  onClick={() => handleToggleCompletion(s.username, p.titleSlug)}
                                                  style={{ outline: 'none' }}
                                                >
                                                  {isDone ? <CheckCircle2 size={12} /> : <div className="circle-icon" style={{ width: '8px', height: '8px' }}></div>}
                                                </button>
                                                <a href={p.url} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
                                                  {p.title}
                                                </a>
                                                <span className={`question-diff-badge ${p.difficulty}`} style={{ fontSize: '0.65rem', padding: '1px 3px' }}>
                                                  {p.difficulty[0]}
                                                </span>
                                              </div>
                                            );
                                          })}
                                        </div>

                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>

                      {/* Pagination Controls */}
                      {totalPages > 1 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.5rem', borderTop: '1px solid var(--glass-border)', fontSize: '0.85rem' }}>
                          <span style={{ opacity: 0.6 }}>Showing {((currentPage-1)*itemsPerPage)+1} to {Math.min(currentPage*itemsPerPage, sortedStudents.length)} of {sortedStudents.length} entries</span>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                              disabled={currentPage === 1}
                            >
                              Previous
                            </button>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                              disabled={currentPage === totalPages}
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>

              </div>
            )}

            {/* VIEW: STUDENT DETAILS */}
            {currentView === 'student-details' && selectedStudent && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                
                {/* Back button */}
                <button 
                  className="btn btn-secondary" 
                  style={{ width: 'fit-content', gap: '0.5rem', padding: '0.5rem 1rem' }}
                  onClick={() => { setCurrentView('dashboard'); setSelectedStudent(null); }}
                >
                  <ArrowLeft size={16} />
                  <span>Back to Dashboard</span>
                </button>

                {/* Profile Header Card */}
                <div className="glass student-detail-header-card">
                  <div className="student-detail-avatar-container">
                    {selectedStudent.avatar ? (
                      <img src={selectedStudent.avatar} alt={selectedStudent.name} className="student-detail-avatar" />
                    ) : (
                      <div className="student-detail-avatar-fallback">
                        {selectedStudent.name[0].toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0 }}>{selectedStudent.name}</h2>
                    <p style={{ margin: '0.2rem 0 0.5rem 0', opacity: 0.6, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>LeetCode Username: <strong>{selectedStudent.username}</strong></span>
                      <a href={selectedStudent.leetcode} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-indigo)' }} title="Open LeetCode Profile">
                        <ExternalLink size={14} />
                      </a>
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span className="badge-row-tag attempted">Cohort: {selectedStudent.groupName}</span>
                      <span className="badge-row-tag solved">Streak: {selectedStudent.currentStreak} days 🔥</span>
                      <span className="badge-row-tag" style={{ background: 'rgba(255,255,255,0.06)' }}>Rank: #{selectedStudent.ranking?.toLocaleString() || 'N/A'}</span>
                    </div>
                  </div>
                  
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
                    <button 
                      className="btn btn-secondary"
                      onClick={() => handleSyncSingleStudent(selectedStudent.username)}
                    >
                      <RefreshCw size={15} />
                      <span>Sync Profile</span>
                    </button>
                  </div>
                </div>

                {/* Metrics boxes */}
                <div className="student-details-metrics-grid">
                  <div className="glass stat-card">
                    <div className="stat-icon-wrapper"><CheckCircle2 size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{selectedStudent.totalSolved}</span>
                      <span className="stat-label">Global Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card emerald">
                    <div className="stat-icon-wrapper"><Award size={20} style={{ color: 'var(--accent-emerald)' }} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{selectedStudent.easySolved}</span>
                      <span className="stat-label">Easy Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card amber">
                    <div className="stat-icon-wrapper"><Award size={20} style={{ color: 'var(--accent-amber)' }} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{selectedStudent.mediumSolved}</span>
                      <span className="stat-label">Medium Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card rose">
                    <div className="stat-icon-wrapper"><Award size={20} style={{ color: 'var(--accent-rose)' }} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{selectedStudent.hardSolved}</span>
                      <span className="stat-label">Hard Solved</span>
                    </div>
                  </div>

                  <div className="glass stat-card">
                    <div className="stat-icon-wrapper"><Award size={20} /></div>
                    <div className="stat-info">
                      <span className="stat-value">{selectedStudent.acceptanceRate}%</span>
                      <span className="stat-label">Acceptance Rate</span>
                    </div>
                  </div>
                </div>

                {/* GitHub style heatmap */}
                <div className="glass" style={{ padding: '1.5rem 2rem', borderRadius: '16px' }}>
                  <h3 style={{ fontSize: '1.05rem', margin: '0 0 0.5rem 0', fontWeight: 700 }}>Submission Calendar Activity</h3>
                  <p style={{ fontSize: '0.85rem', opacity: 0.6, margin: '0 0 1rem 0' }}>Heat map representing the student's daily competitive coding frequency over the last 365 days.</p>
                  {renderCalendarHeatmap(selectedStudent.submissionCalendar)}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', fontSize: '0.75rem', opacity: 0.6, marginTop: '0.5rem', alignItems: 'center' }}>
                    <span>Less</span>
                    <div style={{ width: '10px', height: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '1.5px' }}></div>
                    <div style={{ width: '10px', height: '10px', background: 'rgba(34, 197, 94, 0.2)', borderRadius: '1.5px' }}></div>
                    <div style={{ width: '10px', height: '10px', background: 'rgba(34, 197, 94, 0.5)', borderRadius: '1.5px' }}></div>
                    <div style={{ width: '10px', height: '10px', background: 'rgba(34, 197, 94, 0.8)', borderRadius: '1.5px' }}></div>
                    <div style={{ width: '10px', height: '10px', background: 'rgba(34, 197, 94, 1)', borderRadius: '1.5px' }}></div>
                    <span>More</span>
                  </div>
                </div>

                {/* Problem status checklist table */}
                <div className="glass" style={{ padding: '1.5rem 2rem', borderRadius: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                      <h3 style={{ fontSize: '1.05rem', margin: 0, fontWeight: 700 }}>Assigned Assignment Status</h3>
                      <p style={{ fontSize: '0.85rem', opacity: 0.6, margin: '0.2rem 0 0 0' }}>Inspect solved, attempted and pending questions assigned by you.</p>
                    </div>
                    
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <div className="search-input-wrapper" style={{ width: '220px' }}>
                        <Search size={14} className="search-icon" />
                        <input 
                          type="text" 
                          placeholder="Search questions..." 
                          className="search-input" 
                          value={problemSearch}
                          onChange={(e) => setProblemSearch(e.target.value)}
                        />
                      </div>
                      
                      <button 
                        className="btn btn-secondary"
                        onClick={() => handleToggleAllCompletion(selectedStudent.username, true)}
                        disabled={selectedStudent.completedProblems?.length === getAllProblemUrlsAndDetails(selectedStudent.groupId).length}
                      >
                        Solve All
                      </button>
                      <button 
                        className="btn btn-secondary"
                        onClick={() => handleToggleAllCompletion(selectedStudent.username, false)}
                        disabled={selectedStudent.completedProblems?.length === 0}
                      >
                        Reset All
                      </button>
                    </div>
                  </div>

                  <div className="dashboard-table-container">
                    <table className="dashboard-table" style={{ background: 'none', border: 'none', boxShadow: 'none' }}>
                      <thead>
                        <tr>
                          <th>Question Name</th>
                          <th>Difficulty</th>
                          <th>Status</th>
                          <th>Submission Count</th>
                          <th>Runtime</th>
                          <th>Memory</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {getAllProblemUrlsAndDetails(selectedStudent.groupId)
                          .filter(prob => {
                            if (!problemSearch.trim()) return true;
                            return prob.title.toLowerCase().includes(problemSearch.toLowerCase()) || prob.titleSlug.toLowerCase().includes(problemSearch.toLowerCase());
                          })
                          .map(prob => {
                            const statusDetail = (selectedStudent.assignedProblemStatus || []).find(item => item.titleSlug === prob.titleSlug);
                            const isDone = (selectedStudent.completedProblems || []).includes(prob.titleSlug);
                            
                            let status = 'Not Solved';
                            if (isDone) status = 'Solved';
                            else if (statusDetail && statusDetail.status === 'Attempted') status = 'Attempted';

                            return (
                              <tr key={prob.titleSlug}>
                                <td>
                                  <a href={prob.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, textDecoration: 'none', color: 'inherit' }}>
                                    {prob.title}
                                  </a>
                                </td>
                                <td>
                                  <span className={`question-diff-badge ${prob.difficulty}`}>
                                    {prob.difficulty}
                                  </span>
                                </td>
                                <td>
                                  <span className={`badge-row-tag ${status === 'Solved' ? 'solved' : status === 'Attempted' ? 'attempted' : 'notsolved'}`}>
                                    {status}
                                  </span>
                                </td>
                                <td>{statusDetail?.submissionCount || 0} times</td>
                                <td>{statusDetail?.runtime || 'N/A'}</td>
                                <td>{statusDetail?.memory || 'N/A'}</td>
                                <td>
                                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                    <button 
                                      className="btn btn-secondary"
                                      style={{ padding: '0.3rem 0.5rem', fontSize: '0.75rem' }}
                                      onClick={() => handleToggleCompletion(selectedStudent.username, prob.titleSlug)}
                                    >
                                      Toggle Check
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* VIEW: GROUP MANAGEMENT */}
            {currentView === 'groups' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                
                {/* Cohort actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Tracked Batches</h2>
                  <button 
                    className="btn btn-primary"
                    onClick={() => setShowAddGroup(prev => !prev)}
                  >
                    <Plus size={16} />
                    <span>Create Cohort Group</span>
                  </button>
                </div>

                {/* Add cohort form */}
                {showAddGroup && (
                  <section className="glass import-panel" style={{ padding: '1.5rem', borderRadius: '16px' }}>
                    <h3 style={{ fontSize: '0.95rem', margin: '0 0 1rem 0', fontWeight: 600 }}>Create New Student Group</h3>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                      <input 
                        type="text" 
                        placeholder="Group Name (e.g. BCA B, Java Batch)" 
                        className="search-input"
                        style={{ maxWidth: '320px' }}
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                      />
                      <button className="btn btn-primary" onClick={handleCreateGroup}>Create</button>
                      <button className="btn btn-secondary" onClick={() => setShowAddGroup(false)}>Cancel</button>
                    </div>
                  </section>
                )}

                {/* Cohorts grid */}
                <section style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  {data.groups.map(g => {
                    const gTargets = getAllProblemUrlsAndDetails(g._id);
                    const avgRate = g.students.length === 0 ? 0 : Math.round(
                      g.students.reduce((acc, curr) => {
                        const completedSet = new Set(curr.completedProblems || []);
                        const count = gTargets.filter(p => completedSet.has(p.titleSlug)).length;
                        return acc + count;
                      }, 0) /
                      (g.students.length * (gTargets.length || 1)) * 100
                    );

                    return (
                      <div key={g._id} className="glass" style={{ padding: '1.5rem 2rem', borderRadius: '16px' }}>
                        
                        {/* Group Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                          <div>
                            {editingGroupId === g._id ? (
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                <input 
                                  type="text" 
                                  className="search-input" 
                                  value={editingGroupName} 
                                  onChange={(e) => setEditingGroupName(e.target.value)} 
                                />
                                <button className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }} onClick={() => handleEditGroup(g._id)}>Save</button>
                                <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem' }} onClick={() => setEditingGroupId(null)}>Cancel</button>
                              </div>
                            ) : (
                              <h3 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span>{g.groupName}</span>
                                <button 
                                  className="delete-badge-btn"
                                  style={{ color: 'var(--text-muted)' }}
                                  onClick={() => { setEditingGroupId(g._id); setEditingGroupName(g.groupName); }}
                                  title="Rename group"
                                >
                                  <Edit2 size={13} />
                                </button>
                              </h3>
                            )}
                            <p style={{ margin: '0.2rem 0 0 0', opacity: 0.6, fontSize: '0.85rem' }}>
                              Tracked Students: <strong>{g.students.length}</strong> | Average Assignment Completion: <strong>{avgRate}%</strong>
                            </p>
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button 
                              className="btn btn-secondary"
                              style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}
                              onClick={() => setShowAddStudent(showAddStudent === g._id ? null : g._id)}
                            >
                              <Plus size={14} />
                              <span>Add Student</span>
                            </button>
                            
                            <button 
                              className="btn btn-danger"
                              style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}
                              onClick={() => handleDeleteGroup(g._id, g.groupName)}
                              disabled={g.students.length > 0}
                              title="Delete group (must be empty)"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Add student inline form (Single & Bulk Import) */}
                        {showAddStudent === g._id && (
                          <div className="glass" style={{ padding: '1.25rem 1.5rem', marginBottom: '1.5rem', borderRadius: '12px', border: '1px solid var(--accent-indigo)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                              <h4 style={{ fontSize: '0.9rem', margin: 0, fontWeight: 700 }}>
                                Register Students under "{g.groupName}"
                              </h4>
                              <div style={{ display: 'flex', gap: '0.35rem', background: 'var(--bg-secondary)', padding: '3px', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
                                <button 
                                  className={`btn ${addStudentMode === 'single' ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem', border: 'none' }}
                                  onClick={() => setAddStudentMode('single')}
                                >
                                  Single Student
                                </button>
                                <button 
                                  className={`btn ${addStudentMode === 'bulk' ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem', border: 'none' }}
                                  onClick={() => setAddStudentMode('bulk')}
                                >
                                  Bulk Import (Multiple)
                                </button>
                              </div>
                            </div>

                            {addStudentMode === 'single' ? (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                                <input 
                                  type="text" 
                                  placeholder="Student Full Name (e.g. Sample Student)" 
                                  className="search-input"
                                  style={{ maxWidth: '280px', flex: 1 }}
                                  value={newStudentName}
                                  onChange={(e) => setNewStudentName(e.target.value)}
                                />
                                <input 
                                  type="text" 
                                  placeholder="LeetCode Profile URL or Username" 
                                  className="search-input"
                                  style={{ maxWidth: '340px', flex: 1 }}
                                  value={newStudentLeetcode}
                                  onChange={(e) => setNewStudentLeetcode(e.target.value)}
                                />
                                <button className="btn btn-primary" onClick={() => handleAddStudent(g._id)}>Add Student</button>
                                <button className="btn btn-secondary" onClick={() => setShowAddStudent(null)}>Cancel</button>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                <div style={{ fontSize: '0.78rem', opacity: 0.8, color: 'var(--text-secondary)' }}>
                                  Paste student names and LeetCode links (one per line, comma/tab separated or directly copied from Excel/Sheets):
                                </div>
                                <textarea 
                                  className="import-textarea"
                                  rows={5}
                                  placeholder="Example:&#10;Sample Student, https://leetcode.com/u/your-handle/"
                                  value={bulkStudentText}
                                  onChange={(e) => setBulkStudentText(e.target.value)}
                                ></textarea>
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                  <button className="btn btn-primary" onClick={() => handleAddStudent(g._id)}>Import All Students</button>
                                  <button className="btn btn-secondary" onClick={() => setShowAddStudent(null)}>Cancel</button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Students list inside group */}
                        {g.students.length === 0 ? (
                          <p style={{ fontSize: '0.85rem', opacity: 0.6, fontStyle: 'italic', textAlign: 'center', padding: '1rem 0' }}>No students registered in this group yet.</p>
                        ) : (
                          <div className="dashboard-table-container">
                            <table className="dashboard-table" style={{ background: 'none', border: 'none', boxShadow: 'none' }}>
                              <thead>
                                <tr>
                                  <th>Name</th>
                                  <th>LeetCode profile</th>
                                  <th>Solved on LeetCode</th>
                                  <th>Last Sync time</th>
                                  <th style={{ textAlign: 'right' }}>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {g.students.map(s => (
                                  <tr key={s.username}>
                                    <td>
                                      {editingStudent?.username === s.username ? (
                                        <input 
                                          type="text" 
                                          className="search-input" 
                                          value={editingStudent.name} 
                                          onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })} 
                                        />
                                      ) : (
                                        <strong>{s.name}</strong>
                                      )}
                                    </td>
                                    <td>
                                      {editingStudent?.username === s.username ? (
                                        <input 
                                          type="text" 
                                          className="search-input" 
                                          value={editingStudent.leetcode} 
                                          onChange={(e) => setEditingStudent({ ...editingStudent, leetcode: e.target.value })} 
                                        />
                                      ) : (
                                        <a href={s.leetcode} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-indigo)' }}>{s.username}</a>
                                      )}
                                    </td>
                                    <td>{s.totalSolved} problems</td>
                                    <td>{s.lastSynced ? new Date(s.lastSynced).toLocaleTimeString() : 'Never'}</td>
                                    <td>
                                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                        {editingStudent?.username === s.username ? (
                                          <>
                                            <button className="btn btn-primary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={handleEditStudent}>Save</button>
                                            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => setEditingStudent(null)}>Cancel</button>
                                          </>
                                        ) : (
                                          <>
                                            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => setEditingStudent({ groupId: g._id, username: s.username, name: s.name, leetcode: s.leetcode })}>Edit</button>
                                            <button className="btn btn-danger" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => handleDeleteStudent(g._id, s.username)}>Delete</button>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                      </div>
                    );
                  })}
                </section>

              </div>
            )}

            {/* VIEW: PROBLEM MANAGEMENT */}
            {currentView === 'problems' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                
                {/* Problems page Actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>Date-wise Problems Assignment</h2>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                      {problemGroupFilter === 'all' 
                        ? `Viewing assignments across all classes (${data.problems.length} total)` 
                        : `Showing assignments for ${data.groups.find(g => g._id === problemGroupFilter)?.groupName || 'selected class'} (${data.problems.filter(p => !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(problemGroupFilter)).length} assignments)`
                      }
                    </p>
                  </div>
                  <button 
                    className="btn btn-primary"
                    onClick={() => setShowAddProblem(prev => !prev)}
                  >
                    <Plus size={16} />
                    <span>Assign Problems to Date</span>
                  </button>
                </div>

                {/* FILTER CONTROLS BAR FOR PROGRAM / PROBLEMS PAGE */}
                <section className="control-panel glass" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center', width: '100%' }}>
                    
                    {/* Search by Problem Name / Slug / Date */}
                    <div className="search-input-wrapper" style={{ flex: '1 1 220px', minWidth: '200px' }}>
                      <Search className="search-icon" size={16} />
                      <input 
                        type="text" 
                        className="search-input" 
                        placeholder="Search problems by name, slug or date..." 
                        value={problemSearchQuery}
                        onChange={(e) => setProblemSearchQuery(e.target.value)}
                      />
                      {problemSearchQuery && (
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0 0.5rem', display: 'flex', alignItems: 'center' }}
                          onClick={() => setProblemSearchQuery('')}
                          title="Clear search"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {/* Class / Cohort Filter Dropdown */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Users size={13} />
                        <span>Filter by Class</span>
                      </label>
                      <select 
                        className="select-filter"
                        style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit', fontWeight: 600 }}
                        value={problemGroupFilter}
                        onChange={(e) => setProblemGroupFilter(e.target.value)}
                      >
                        <option value="all">🎓 All Classes ({data.problems.length} assignments)</option>
                        {data.groups.map(g => {
                          const count = data.problems.filter(p => !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(g._id)).length;
                          return (
                            <option key={g._id} value={g._id}>
                              {g.groupName} ({count} assignments • {g.students?.length || 0} students)
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Date filter dropdown */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={13} />
                        <span>Filter by Date</span>
                      </label>
                      <select 
                        className="select-filter"
                        style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit' }}
                        value={problemDateFilter}
                        onChange={(e) => setProblemDateFilter(e.target.value)}
                      >
                        <option value="all">All Dates</option>
                        {Array.from(new Set(data.problems.map(p => p.date)))
                          .sort((a, b) => new Date(b) - new Date(a))
                          .map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                      </select>
                    </div>

                  </div>

                  {/* Quick Class Pills for 1-click filtering */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--glass-border)', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginRight: '0.25rem' }}>
                      Select Class:
                    </span>
                    <button
                      className={`btn ${problemGroupFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem', borderRadius: '20px' }}
                      onClick={() => setProblemGroupFilter('all')}
                    >
                      All Classes ({data.problems.length})
                    </button>
                    {data.groups.map(g => {
                      const count = data.problems.filter(p => !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(g._id)).length;
                      const isActive = problemGroupFilter === g._id;
                      return (
                        <button
                          key={g._id}
                          className={`btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem', borderRadius: '20px' }}
                          onClick={() => setProblemGroupFilter(g._id)}
                        >
                          {g.groupName} ({count})
                        </button>
                      );
                    })}

                    {/* Clear filter button if active */}
                    {(problemGroupFilter !== 'all' || problemDateFilter !== 'all' || problemSearchQuery) && (
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '20px', marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '4px' }}
                        onClick={() => {
                          setProblemGroupFilter('all');
                          setProblemDateFilter('all');
                          setProblemSearchQuery('');
                        }}
                      >
                        <X size={12} />
                        <span>Reset Filters</span>
                      </button>
                    )}
                  </div>
                </section>

                {/* Assign problems form */}
                {showAddProblem && (
                  <section className="glass import-panel" style={{ padding: '1.5rem', borderRadius: '16px' }}>
                    <h3 style={{ fontSize: '0.95rem', margin: '0 0 1rem 0', fontWeight: 600 }}>Create Problems Assignment</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column', maxWidth: '280px' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Target Assignment Date</label>
                        <input 
                          type="date" 
                          style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                          value={problemDate}
                          onChange={(e) => setProblemDate(e.target.value)}
                        />
                      </div>
                      
                      <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Target Cohort Groups</label>
                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                            <input 
                              type="radio" 
                              name="targetGroupOption" 
                              value="all" 
                              checked={targetGroupOption === 'all'} 
                              onChange={() => setTargetGroupOption('all')} 
                            />
                            <span>All Groups</span>
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                            <input 
                              type="radio" 
                              name="targetGroupOption" 
                              value="custom" 
                              checked={targetGroupOption === 'custom'} 
                              onChange={() => setTargetGroupOption('custom')} 
                            />
                            <span>Select Specific Groups</span>
                          </label>
                        </div>
                        {targetGroupOption === 'custom' && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.5rem', padding: '0.75rem', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
                            {data.groups.map(g => {
                              const isChecked = selectedTargetGroups.includes(g._id);
                              return (
                                <label key={g._id} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                                  <input 
                                    type="checkbox" 
                                    checked={isChecked} 
                                    onChange={() => {
                                      if (isChecked) {
                                        setSelectedTargetGroups(prev => prev.filter(id => id !== g._id));
                                      } else {
                                        setSelectedTargetGroups(prev => [...prev, g._id]);
                                      }
                                    }}
                                  />
                                  <span>{g.groupName}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      
                      <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Paste LeetCode Question Links</label>
                        <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Delimit multiple links using commas or newlines. Allow unlimited links.</span>
                        <textarea 
                          className="import-textarea"
                          placeholder="Example:&#10;https://leetcode.com/problems/two-sum/&#10;https://leetcode.com/problems/palindrome-number/&#10;reverse-string"
                          value={problemLinks}
                          onChange={(e) => setProblemLinks(e.target.value)}
                        ></textarea>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="btn btn-primary" onClick={handleAssignProblems}>Assign target problems</button>
                        <button className="btn btn-secondary" onClick={() => setShowAddProblem(false)}>Cancel</button>
                      </div>
                    </div>
                  </section>
                )}

                {/* Assignments list */}
                <section style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {(() => {
                    // Filter problems according to class, date, and search
                    const filteredProblems = data.problems
                      .filter(p => {
                        // Class / Group filter
                        if (problemGroupFilter !== 'all') {
                          const isTargeted = !p.groupIds || p.groupIds.length === 0 || p.groupIds.includes(problemGroupFilter);
                          if (!isTargeted) return false;
                        }
                        // Date filter
                        if (problemDateFilter !== 'all') {
                          if (p.date !== problemDateFilter) return false;
                        }
                        // Search query
                        if (problemSearchQuery.trim()) {
                          const query = problemSearchQuery.toLowerCase().trim();
                          const matchDate = p.date.includes(query);
                          const matchQuestion = p.questions.some(qUrl => {
                            let slug = qUrl;
                            if (qUrl.includes('leetcode.com')) {
                              const m = qUrl.match(/\/problems\/([a-zA-Z0-9-]+)/);
                              if (m && m[1]) slug = m[1];
                            }
                            const cacheEntry = (data.questionCache || []).find(c => c.titleSlug === slug);
                            return slug.toLowerCase().includes(query) || (cacheEntry?.title && cacheEntry.title.toLowerCase().includes(query));
                          });
                          if (!matchDate && !matchQuestion) return false;
                        }
                        return true;
                      })
                      .sort((a, b) => new Date(b.date) - new Date(a.date));

                    if (filteredProblems.length === 0) {
                      return (
                        <div className="glass" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)', borderRadius: '16px' }}>
                          <AlertCircle size={36} style={{ opacity: 0.5, marginBottom: '0.75rem' }} />
                          <p style={{ margin: 0, fontWeight: 500 }}>
                            {data.problems.length === 0 
                              ? 'No problem assignments scheduled yet. Assign problems above.' 
                              : `No problem assignments found for the selected ${problemGroupFilter !== 'all' ? `class (${data.groups.find(g => g._id === problemGroupFilter)?.groupName})` : 'filters'}.`
                            }
                          </p>
                          {(problemGroupFilter !== 'all' || problemDateFilter !== 'all' || problemSearchQuery) && (
                            <button 
                              className="btn btn-secondary" 
                              style={{ marginTop: '1rem', padding: '0.4rem 1rem', fontSize: '0.85rem' }}
                              onClick={() => {
                                setProblemGroupFilter('all');
                                setProblemDateFilter('all');
                                setProblemSearchQuery('');
                              }}
                            >
                              Show All Classes & Assignments
                            </button>
                          )}
                        </div>
                      );
                    }

                    return filteredProblems.map(p => {
                      const problemId = p._id || p.date;
                      const isEditing = editingProblemId === problemId;

                      // Extract problem slugs for this assignment
                      const pSlugs = p.questions.map(qUrl => {
                        let slug = qUrl;
                        if (qUrl.includes('leetcode.com')) {
                          const m = qUrl.match(/\/problems\/([a-zA-Z0-9-]+)/);
                          if (m && m[1]) slug = m[1];
                        }
                        return slug;
                      });

                      // Determine relevant classes to show data for
                      const relevantGroups = problemGroupFilter !== 'all'
                        ? data.groups.filter(g => g._id === problemGroupFilter)
                        : (p.groupIds && p.groupIds.length > 0 
                            ? data.groups.filter(g => p.groupIds.includes(g._id))
                            : data.groups);

                      return (
                        <div key={problemId} className="glass" style={{ padding: '1.5rem 2rem', borderRadius: '16px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                              {isEditing ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                  <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Scheduled Date:</span>
                                  <input 
                                    type="date"
                                    style={{ padding: '0.4rem 0.6rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                                    value={editingProblemDateVal}
                                    onChange={(e) => setEditingProblemDateVal(e.target.value)}
                                  />
                                </div>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                  <h3 style={{ fontSize: '1.05rem', margin: 0, fontWeight: 700 }}>
                                    Scheduled Date: <strong>{p.date}</strong>
                                  </h3>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                    ({p.questions.length} {p.questions.length === 1 ? 'problem' : 'problems'})
                                  </span>
                                </div>
                              )}
                              
                              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.75rem', opacity: 0.7 }}>Target:</span>
                                {(!p.groupIds || p.groupIds.length === 0) ? (
                                  <span className="badge-row-tag attempted" style={{ background: 'rgba(255,255,255,0.06)', fontSize: '0.7rem', padding: '1px 6px' }}>
                                    All Groups
                                  </span>
                                ) : (
                                  p.groupIds.map(id => {
                                    const group = data.groups.find(g => g._id === id);
                                    const isHighlighted = problemGroupFilter === id;
                                    return (
                                      <span 
                                        key={id} 
                                        className="badge-row-tag solved" 
                                        style={{ 
                                          fontSize: '0.7rem', 
                                          padding: '1px 6px',
                                          outline: isHighlighted ? '2px solid var(--accent-indigo)' : 'none',
                                          fontWeight: isHighlighted ? 700 : 500
                                        }}
                                      >
                                        {group ? group.groupName : id}
                                      </span>
                                    );
                                  })
                                )}
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              {isEditing ? (
                                <>
                                  <button className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }} onClick={() => handleUpdateProblems(problemId)}>Save</button>
                                  <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem' }} onClick={() => { setEditingProblemId(null); setEditingProblemDateVal(''); }}>Cancel</button>
                                </>
                              ) : (
                                <>
                                  <button 
                                    className="btn btn-secondary" 
                                    style={{ padding: '0.35rem 0.75rem' }} 
                                    onClick={() => { 
                                      setEditingProblemId(problemId); 
                                      setEditingProblemDateVal(p.date);
                                      setEditingProblemLinks(p.questions.join(', '));
                                      setEditingProblemGroupOption(p.groupIds && p.groupIds.length > 0 ? 'custom' : 'all');
                                      setEditingProblemGroups(p.groupIds || []);
                                    }}
                                  >
                                    Edit list
                                  </button>
                                  <button className="btn btn-danger" style={{ padding: '0.35rem 0.75rem' }} onClick={() => handleDeleteProblems(problemId, p.date)}>Delete</button>
                                </>
                              )}
                            </div>
                          </div>

                          {isEditing ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Target Cohort Groups</label>
                                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                                    <input 
                                      type="radio" 
                                      name={`editGroupOption-${problemId}`}
                                      value="all" 
                                      checked={editingProblemGroupOption === 'all'} 
                                      onChange={() => setEditingProblemGroupOption('all')} 
                                    />
                                    <span>All Groups</span>
                                  </label>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                                    <input 
                                      type="radio" 
                                      name={`editGroupOption-${problemId}`}
                                      value="custom" 
                                      checked={editingProblemGroupOption === 'custom'} 
                                      onChange={() => setEditingProblemGroupOption('custom')} 
                                    />
                                    <span>Select Specific Groups</span>
                                  </label>
                                </div>
                                {editingProblemGroupOption === 'custom' && (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.5rem', padding: '0.75rem', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
                                    {data.groups.map(g => {
                                      const isChecked = editingProblemGroups.includes(g._id);
                                      return (
                                        <label key={g._id} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                                          <input 
                                            type="checkbox" 
                                            checked={isChecked} 
                                            onChange={() => {
                                              if (isChecked) {
                                                setEditingProblemGroups(prev => prev.filter(id => id !== g._id));
                                              } else {
                                                setEditingProblemGroups(prev => [...prev, g._id]);
                                              }
                                            }}
                                          />
                                          <span>{g.groupName}</span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                              <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column' }}>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Paste LeetCode Question Links</label>
                                <textarea 
                                  className="import-textarea"
                                  value={editingProblemLinks}
                                  onChange={(e) => setEditingProblemLinks(e.target.value)}
                                ></textarea>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              {/* Questions badge pills */}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                {p.questions.map(qUrl => {
                                  let slug = '';
                                  if (qUrl.includes('leetcode.com')) {
                                    const match = qUrl.match(/\/problems\/([a-zA-Z0-9-]+)/);
                                    if (match && match[1]) slug = match[1];
                                  } else {
                                    slug = qUrl;
                                  }
                                  
                                  const cacheEntry = (data.questionCache || []).find(q => q.titleSlug === slug);

                                  // If a specific class is selected, calculate how many students solved this problem
                                  let classSolvedStat = null;
                                  if (problemGroupFilter !== 'all') {
                                    const grp = data.groups.find(g => g._id === problemGroupFilter);
                                    if (grp && grp.students && grp.students.length > 0) {
                                      const solvedCount = grp.students.filter(s => (s.completedProblems || []).includes(slug)).length;
                                      const totalCount = grp.students.length;
                                      classSolvedStat = { solvedCount, totalCount, pct: Math.round((solvedCount / totalCount) * 100) };
                                    }
                                  }

                                  return (
                                    <div key={qUrl} className="problem-preview-badge" style={{ padding: '0.4rem 0.8rem', borderRadius: '8px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      <span className={`question-diff-badge ${cacheEntry?.difficulty || 'Easy'}`} style={{ padding: '1px 4px' }}>
                                        {(cacheEntry?.difficulty || 'Easy')[0]}
                                      </span>
                                      <a href={cacheEntry?.url || qUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none', fontWeight: 500 }}>
                                        {cacheEntry?.title || slug}
                                      </a>
                                      {classSolvedStat && (
                                        <span 
                                          style={{ 
                                            fontSize: '0.7rem', 
                                            padding: '1px 6px', 
                                            borderRadius: '8px', 
                                            background: classSolvedStat.pct >= 70 ? 'rgba(34, 197, 94, 0.15)' : 'rgba(255, 255, 255, 0.08)',
                                            color: classSolvedStat.pct >= 70 ? '#4ade80' : 'var(--text-secondary)',
                                            fontWeight: 600,
                                            marginLeft: '2px'
                                          }}
                                          title={`${classSolvedStat.solvedCount} of ${classSolvedStat.totalCount} students in this class solved this question`}
                                        >
                                          {classSolvedStat.solvedCount}/{classSolvedStat.totalCount} solved
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Class-wise Progress & Completion Metrics */}
                              {relevantGroups.length > 0 && (
                                <div style={{ 
                                  marginTop: '0.35rem', 
                                  padding: '0.65rem 0.85rem', 
                                  borderRadius: '10px', 
                                  background: 'rgba(255, 255, 255, 0.02)', 
                                  border: '1px solid var(--glass-border)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.4rem'
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                      <Users size={12} />
                                      {problemGroupFilter !== 'all' ? `${relevantGroups[0]?.groupName} Class Progress:` : 'Class Progress:'}
                                    </span>
                                    
                                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                                      {relevantGroups.map(g => {
                                        const totalStudents = g.students?.length || 0;
                                        if (totalStudents === 0) return null;

                                        // Students who completed all questions of this assignment
                                        const completedCount = g.students.filter(s => {
                                          const doneSet = new Set(s.completedProblems || []);
                                          return pSlugs.every(slug => doneSet.has(slug));
                                        }).length;

                                        const percentage = Math.round((completedCount / totalStudents) * 100);

                                        return (
                                          <div 
                                            key={g._id} 
                                            style={{ 
                                              display: 'flex', 
                                              alignItems: 'center', 
                                              gap: '6px', 
                                              fontSize: '0.75rem',
                                              padding: '2px 8px',
                                              borderRadius: '6px',
                                              background: 'var(--bg-secondary)',
                                              border: '1px solid var(--glass-border)'
                                            }}
                                          >
                                            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{g.groupName}:</span>
                                            <span style={{ 
                                              color: percentage >= 70 ? '#22c55e' : percentage >= 40 ? '#eab308' : '#ef4444', 
                                              fontWeight: 700 
                                            }}>
                                              {completedCount}/{totalStudents} students completed ({percentage}%)
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              )}

                            </div>
                          )}

                        </div>
                      );
                    });
                  })()}
                </section>

              </div>
            )}

            {/* VIEW: REPORT (GLASSMORPHIC STYLED MATRIX) */}
            {currentView === 'report' && (() => {
              const filteredStudents = getFilteredStudentsForReport();
              const reportCols = getReportColumns();

              let totalCompleted = 0;
              let totalPending = 0;
              let totalTargeted = 0;

              filteredStudents.forEach(s => {
                const completedSet = new Set(s.completedProblems || []);
                reportCols.forEach(col => {
                  const isTargeted = !col.groupIds || col.groupIds.length === 0 || col.groupIds.includes(s.groupId);
                  if (isTargeted) {
                    totalTargeted++;
                    if (completedSet.has(col.titleSlug)) {
                      totalCompleted++;
                    } else {
                      totalPending++;
                    }
                  }
                });
              });

              const overallPct = totalTargeted > 0 ? Math.round((totalCompleted / totalTargeted) * 100) : 0;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  
                  {/* TOP SUMMARY METRICS CARDS */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div className="glass" style={{ padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Users size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>TOTAL PROFILES</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>{filteredStudents.length}</div>
                      </div>
                    </div>

                    <div className="glass" style={{ padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <BookOpen size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>TARGET QUESTIONS</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>{reportCols.length}</div>
                      </div>
                    </div>

                    <div className="glass" style={{ padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <CheckCircle2 size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>TOTAL COMPLETED</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#34d399' }}>{totalCompleted}</div>
                      </div>
                    </div>

                    <div className="glass" style={{ padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(244, 63, 94, 0.15)', color: '#fb7185', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <AlertCircle size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>TOTAL PENDING</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fb7185' }}>{totalPending}</div>
                      </div>
                    </div>

                    <div className="glass" style={{ padding: '1rem 1.25rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Award size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>COMPLETION RATE</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fbbf24' }}>{overallPct}%</div>
                      </div>
                    </div>
                  </div>

                  {/* CONTROL & FILTER PANEL */}
                  <section className="control-panel glass" style={{ padding: '1rem 1.25rem', borderRadius: '16px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', width: '100%' }}>
                      
                      {/* Search */}
                      <div className="search-input-wrapper" style={{ flex: 1, minWidth: '220px' }}>
                        <Search className="search-icon" size={16} />
                        <input 
                          type="text" 
                          className="search-input" 
                          placeholder="Search student by name, roll no, or profile..." 
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>

                      {/* Group filter */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Cohort filter</label>
                        <select 
                          className="select-filter"
                          style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit' }}
                          value={groupFilter}
                          onChange={(e) => setGroupFilter(e.target.value)}
                        >
                          {data.groups.map(g => (
                            <option key={g._id} value={g._id}>{g.groupName}</option>
                          ))}
                        </select>
                      </div>

                      {/* Date filter selector */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Assign Date</label>
                        <select 
                          className="select-filter"
                          style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit' }}
                          value={dateFilter}
                          onChange={(e) => setDateFilter(e.target.value)}
                        >
                          <option value="all">All Dates</option>
                          {data.problems
                            .map(p => p.date)
                            .filter((value, index, self) => self.indexOf(value) === index)
                            .sort((a, b) => new Date(b) - new Date(a))
                            .map(d => (
                              <option key={d} value={d}>{d}</option>
                            ))
                          }
                        </select>
                      </div>

                      {/* Export Action Buttons */}
                      <div style={{ display: 'flex', gap: '0.5rem', marginLeft: 'auto' }}>
                        <button 
                          className="btn btn-secondary"
                          onClick={handleExportCSV}
                          title="Export Full Report Matrix CSV"
                        >
                          <Download size={15} />
                          <span>Export CSV</span>
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* SPREADSHEET CONTAINER */}
                  <div className="sheets-container">
                    {/* Report Summary Bar */}
                    <div className="sheets-toolbar" style={{ justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.82rem' }}>
                        <span style={{ background: '#d1fae5', color: '#047857', padding: '4px 12px', borderRadius: '20px', fontWeight: 800 }}>
                          Completed: {totalCompleted}
                        </span>
                        <span style={{ background: '#ffe4e6', color: '#be123c', padding: '4px 12px', borderRadius: '20px', fontWeight: 800 }}>
                          Pending: {totalPending}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 700 }}>
                        Showing {filteredStudents.length} Profiles × {reportCols.length} Target Questions
                      </div>
                    </div>

                    {/* Scrollable Table View */}
                    <div className="sheets-table-wrapper">
                      <table className="sheets-table">
                        <thead>
                          {/* Header Row 1: Dates & Primary Meta */}
                          <tr>
                            <th rowSpan={3} className="meta-header sheets-col-sl">Sl. No.</th>
                            <th rowSpan={3} className="meta-header sheets-col-name">Name</th>
                            <th rowSpan={3} className="meta-header sheets-col-link">LeetCode Profile Link</th>
                            <th rowSpan={3} className="meta-header meta-header-completed" style={{ minWidth: '140px' }}>Completed Questions</th>
                            <th rowSpan={3} className="meta-header meta-header-pending" style={{ minWidth: '140px' }}>Pending Questions</th>
                            
                            {reportCols.map((col, idx) => (
                              <th key={`${col.date}-${col.titleSlug}-${idx}`} className="date-header">
                                {col.formattedDate}
                              </th>
                            ))}
                          </tr>

                          {/* Header Row 2: Problem Titles */}
                          <tr>
                            {reportCols.map((col, idx) => (
                              <th key={`${col.date}-${col.titleSlug}-title-${idx}`} className="title-header" title={col.rawTitle}>
                                {col.displayTitle}
                              </th>
                            ))}
                          </tr>

                          {/* Header Row 3: STATUS Label */}
                          <tr>
                            {reportCols.map((col, idx) => (
                              <th key={`${col.date}-${col.titleSlug}-status-${idx}`} className="status-header">
                                STATUS
                              </th>
                            ))}
                          </tr>
                        </thead>

                        <tbody>
                          {filteredStudents.map((s, sIdx) => {
                            const completedSet = new Set(s.completedProblems || []);

                            // Calculate completed & pending target questions count for this student
                            let completedCount = 0;
                            let pendingCount = 0;

                            reportCols.forEach(col => {
                              const isTargeted = !col.groupIds || col.groupIds.length === 0 || col.groupIds.includes(s.groupId);
                              if (isTargeted) {
                                if (completedSet.has(col.titleSlug)) {
                                  completedCount++;
                                } else {
                                  pendingCount++;
                                }
                              }
                            });

                            return (
                              <tr key={s.username}>
                                <td className="sheets-col-sl">{sIdx + 1}</td>
                                <td className="sheets-col-name">{s.name}</td>
                                <td className="sheets-col-link">
                                  <a 
                                    href={s.leetcode} 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none', fontSize: '0.78rem' }}
                                  >
                                    {s.leetcode.replace(/^https?:\/\//, '')}
                                  </a>
                                </td>
                                <td style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.95rem', color: '#047857', background: '#ecfdf5' }}>
                                  {completedCount}
                                </td>
                                <td style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.95rem', color: '#be123c', background: '#fff1f2' }}>
                                  {pendingCount}
                                </td>

                                {/* Problem status cells */}
                                {reportCols.map((col, cIdx) => {
                                  const isTargeted = !col.groupIds || col.groupIds.length === 0 || col.groupIds.includes(s.groupId);
                                  if (!isTargeted) {
                                    return (
                                      <td key={cIdx} style={{ textAlign: 'center' }}>
                                        <span className="sheets-status-pill na">N/A</span>
                                      </td>
                                    );
                                  }

                                  const isCompleted = completedSet.has(col.titleSlug);

                                  return (
                                    <td key={cIdx} style={{ textAlign: 'center' }}>
                                      <button 
                                        className={`sheets-status-pill ${isCompleted ? 'completed' : 'pending'}`}
                                        onClick={() => handleToggleCompletion(s.username, col.titleSlug)}
                                        title="Click to toggle status"
                                      >
                                        <span>{isCompleted ? 'Completed' : 'Pending'}</span>
                                        <ChevronDown size={11} />
                                      </button>
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                </div>
              );
            })()}

            {/* VIEW: NOTIFICATIONS */}
            {currentView === 'notifications' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                
                <div className="notifications-panel-grid">
                  
                  {/* Category 1: Students with incomplete assignments */}
                  <div className="glass" style={{ padding: '1.5rem 2rem', borderRadius: '16px' }}>
                    <h3 style={{ fontSize: '1.05rem', margin: '0 0 1rem 0', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-rose)' }}>
                      <AlertCircle size={16} />
                      <span>Incomplete Assignments</span>
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {getAllStudents()
                        .filter(s => {
                          const targets = getAllProblemUrlsAndDetails(s.groupId);
                          const completed = (s.completedProblems || []).filter(slug => targets.some(p => p.titleSlug === slug)).length;
                          return completed < targets.length;
                        })
                        .map(s => {
                          const targets = getAllProblemUrlsAndDetails(s.groupId);
                          const completed = (s.completedProblems || []).filter(slug => targets.some(p => p.titleSlug === slug)).length;
                          const pct = targets.length > 0 ? Math.round((completed / targets.length) * 100) : 0;

                          return (
                            <div key={s.username} className="notification-item-row">
                              <div>
                                <strong>{s.name}</strong>
                                <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>Cohort: {s.groupName}</div>
                              </div>
                              <span className="badge-row-tag notsolved">{pct}% done ({completed}/{targets.length})</span>
                            </div>
                          );
                        })}
                      {getAllStudents().filter(s => {
                        const targets = getAllProblemUrlsAndDetails(s.groupId);
                        const completed = (s.completedProblems || []).filter(slug => targets.some(p => p.titleSlug === slug)).length;
                        return completed < targets.length;
                      }).length === 0 && (
                        <p style={{ opacity: 0.6, fontSize: '0.85rem', fontStyle: 'italic', textAlign: 'center', padding: '1rem 0' }}>All students have completed 100% of assignments!</p>
                      )}
                    </div>
                  </div>

                  {/* Category 2: Students with 100% completion */}
                  <div className="glass" style={{ padding: '1.5rem 2rem', borderRadius: '16px' }}>
                    <h3 style={{ fontSize: '1.05rem', margin: '0 0 1rem 0', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-emerald)' }}>
                      <CheckCircle2 size={16} />
                      <span>100% Target Completion</span>
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {getAllStudents()
                        .filter(s => {
                          const targets = getAllProblemUrlsAndDetails(s.groupId);
                          if (targets.length === 0) return false;
                          const completed = (s.completedProblems || []).filter(slug => targets.some(p => p.titleSlug === slug)).length;
                          return completed === targets.length;
                        })
                        .map(s => (
                          <div key={s.username} className="notification-item-row">
                            <div>
                              <strong>{s.name}</strong>
                              <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>Cohort: {s.groupName}</div>
                            </div>
                            <span className="badge-row-tag solved">Completed 🎉</span>
                          </div>
                        ))}
                      {getAllStudents().filter(s => {
                        const targets = getAllProblemUrlsAndDetails(s.groupId);
                        if (targets.length === 0) return false;
                        const completed = (s.completedProblems || []).filter(slug => targets.some(p => p.titleSlug === slug)).length;
                        return completed === targets.length;
                      }).length === 0 && (
                        <p style={{ opacity: 0.6, fontSize: '0.85rem', fontStyle: 'italic', textAlign: 'center', padding: '1rem 0' }}>No students have completed 100% of targets yet.</p>
                      )}
                    </div>
                  </div>

                  {/* Category 3: Recently added problems */}
                  <div className="glass" style={{ padding: '1.5rem 2rem', borderRadius: '16px' }}>
                    <h3 style={{ fontSize: '1.05rem', margin: '0 0 1rem 0', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-indigo)' }}>
                      <Calendar size={16} />
                      <span>Recently Scheduled Problems</span>
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {data.problems
                        .sort((a,b) => new Date(b.date) - new Date(a.date))
                        .slice(0, 3)
                        .map(p => (
                          <div key={p.date} className="notification-item-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Assigned Date: {p.date}</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              {p.questions.map(q => {
                                let slug = '';
                                if (q.includes('leetcode.com')) {
                                  const match = q.match(/\/problems\/([a-zA-Z0-9-]+)/);
                                  if (match && match[1]) slug = match[1];
                                } else slug = q;
                                return <span key={q} className="badge-row-tag attempted" style={{ fontSize: '0.7rem' }}>{slug}</span>;
                              })}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                </div>

              </div>
            )}

            {/* VIEW: ERRORS & FLAGGED PROFILES */}
            {currentView === 'errors' && (() => {
              const allFlagged = getFlaggedProfiles();
              const filteredFlagged = getFilteredFlaggedProfiles();

              const count404 = allFlagged.filter(s => s.flags.some(f => f.type === '404')).length;
              const countZeroSolved = allFlagged.filter(s => s.flags.some(f => f.type === 'zero_solved')).length;
              const countZeroAssigned = allFlagged.filter(s => s.flags.some(f => f.type === 'zero_assignments')).length;
              const countInvalidUrl = allFlagged.filter(s => s.flags.some(f => f.type === 'invalid_url')).length;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  
                  {/* TOP KPI ERROR STATS CARDS */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    
                    <div className="glass error-stat-card" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px', borderLeft: '4px solid #ef4444' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Flagged Profiles</div>
                          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#ef4444', marginTop: '0.25rem' }}>{allFlagged.length}</div>
                        </div>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <AlertTriangle size={22} />
                        </div>
                      </div>
                    </div>

                    <div className="glass error-stat-card" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px', borderLeft: '4px solid #f87171' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>404 Page Errors</div>
                          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f87171', marginTop: '0.25rem' }}>{count404}</div>
                        </div>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(248, 113, 113, 0.15)', color: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <ShieldAlert size={22} />
                        </div>
                      </div>
                    </div>

                    <div className="glass error-stat-card" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px', borderLeft: '4px solid #fb923c' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>0 Solved Problems</div>
                          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fb923c', marginTop: '0.25rem' }}>{countZeroSolved}</div>
                        </div>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(251, 146, 60, 0.15)', color: '#fb923c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <AlertCircle size={22} />
                        </div>
                      </div>
                    </div>

                    <div className="glass error-stat-card" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px', borderLeft: '4px solid #facc15' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>0% Assignments</div>
                          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#facc15', marginTop: '0.25rem' }}>{countZeroAssigned}</div>
                        </div>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(250, 204, 21, 0.15)', color: '#facc15', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <BookOpen size={22} />
                        </div>
                      </div>
                    </div>

                    <div className="glass error-stat-card" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px', borderLeft: '4px solid #c084fc' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Invalid Links</div>
                          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#c084fc', marginTop: '0.25rem' }}>{countInvalidUrl}</div>
                        </div>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(192, 132, 252, 0.15)', color: '#c084fc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <ExternalLink size={22} />
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* CONTROL FILTER PANEL */}
                  <section className="control-panel glass" style={{ padding: '1.25rem 1.5rem', borderRadius: '16px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      
                      {/* Category Pills */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                        <button 
                          className={`error-filter-tab ${errorCategoryFilter === 'all' ? 'active' : ''}`}
                          onClick={() => setErrorCategoryFilter('all')}
                        >
                          <span>All Flagged</span>
                          <span style={{ fontSize: '0.7rem', opacity: 0.8, background: 'rgba(0,0,0,0.2)', padding: '1px 6px', borderRadius: '10px' }}>{allFlagged.length}</span>
                        </button>
                        <button 
                          className={`error-filter-tab ${errorCategoryFilter === '404' ? 'active' : ''}`}
                          onClick={() => setErrorCategoryFilter('404')}
                        >
                          <span>404 Missing</span>
                          <span style={{ fontSize: '0.7rem', opacity: 0.8, background: 'rgba(0,0,0,0.2)', padding: '1px 6px', borderRadius: '10px' }}>{count404}</span>
                        </button>
                        <button 
                          className={`error-filter-tab ${errorCategoryFilter === 'zero_solved' ? 'active' : ''}`}
                          onClick={() => setErrorCategoryFilter('zero_solved')}
                        >
                          <span>0 Solved</span>
                          <span style={{ fontSize: '0.7rem', opacity: 0.8, background: 'rgba(0,0,0,0.2)', padding: '1px 6px', borderRadius: '10px' }}>{countZeroSolved}</span>
                        </button>
                        <button 
                          className={`error-filter-tab ${errorCategoryFilter === 'zero_assignments' ? 'active' : ''}`}
                          onClick={() => setErrorCategoryFilter('zero_assignments')}
                        >
                          <span>0% Progress</span>
                          <span style={{ fontSize: '0.7rem', opacity: 0.8, background: 'rgba(0,0,0,0.2)', padding: '1px 6px', borderRadius: '10px' }}>{countZeroAssigned}</span>
                        </button>
                        <button 
                          className={`error-filter-tab ${errorCategoryFilter === 'invalid_url' ? 'active' : ''}`}
                          onClick={() => setErrorCategoryFilter('invalid_url')}
                        >
                          <span>Invalid Link</span>
                          <span style={{ fontSize: '0.7rem', opacity: 0.8, background: 'rgba(0,0,0,0.2)', padding: '1px 6px', borderRadius: '10px' }}>{countInvalidUrl}</span>
                        </button>
                      </div>

                      {/* Group Filter, Search, & Sync Actions */}
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginLeft: 'auto' }}>
                        <select 
                          className="select-filter"
                          style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'var(--bg-secondary)', color: 'inherit' }}
                          value={errorGroupFilter}
                          onChange={(e) => setErrorGroupFilter(e.target.value)}
                        >
                          <option value="all">All Groups</option>
                          {data.groups.map(g => (
                            <option key={g._id} value={g._id}>{g.groupName}</option>
                          ))}
                        </select>

                        <div className="search-input-wrapper" style={{ minWidth: '180px' }}>
                          <Search className="search-icon" size={15} />
                          <input 
                            type="text" 
                            className="search-input" 
                            placeholder="Filter error profiles..." 
                            value={errorSearchText}
                            onChange={(e) => setErrorSearchText(e.target.value)}
                          />
                        </div>

                        <button 
                          className="btn btn-primary" 
                          onClick={handleSyncAll}
                          disabled={syncStatus.status === 'running' || isSyncingFlaggedOnly}
                          title="Trigger full background GraphQL sync across all student accounts"
                        >
                          <RefreshCw className={syncStatus.status === 'running' ? 'spinner' : ''} size={15} />
                          <span>{syncStatus.status === 'running' ? 'Scanning...' : 'Sync & Re-Scan All'}</span>
                        </button>

                        <button 
                          className="btn btn-secondary" 
                          onClick={handleSyncFlaggedOnly}
                          disabled={syncStatus.status === 'running' || isSyncingFlaggedOnly || allFlagged.length === 0}
                          title="Re-check only currently flagged error profiles"
                        >
                          <RefreshCw className={isSyncingFlaggedOnly ? 'spinner' : ''} size={15} />
                          <span>{isSyncingFlaggedOnly ? 'Re-checking...' : `Re-Sync Flagged (${allFlagged.length})`}</span>
                        </button>
                      </div>

                    </div>
                  </section>

                  {/* FLAGGED PROFILES TABLE */}
                  <div className="glass" style={{ borderRadius: '16px', overflow: 'hidden' }}>
                    {filteredFlagged.length === 0 ? (
                      <div className="error-empty-state">
                        <CheckCircle2 size={48} style={{ color: 'var(--accent-emerald)', marginBottom: '1rem', opacity: 0.8 }} />
                        <h3 style={{ margin: '0 0 0.5rem 0', fontWeight: 700 }}>No Error Profiles Found!</h3>
                        <p style={{ margin: 0, opacity: 0.6, fontSize: '0.88rem', maxWidth: '420px' }}>
                          {allFlagged.length === 0
                            ? 'All student profiles across cohort groups are online and actively solving problems with valid links.'
                            : 'No student profiles match your currently selected error filters.'}
                        </p>
                      </div>
                    ) : (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                          <thead>
                            <tr style={{ background: 'rgba(255, 255, 255, 0.04)', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}>
                              <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Student Name</th>
                              <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Cohort Group</th>
                              <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>LeetCode Profile Link</th>
                              <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Detected Issues</th>
                              <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Error Details</th>
                              <th style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>Last Synced</th>
                              <th style={{ padding: '1rem 1.25rem', fontWeight: 700, textAlign: 'right' }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredFlagged.map(s => (
                              <tr key={s.username} className="error-profile-row" style={{ borderBottom: '1px solid var(--glass-border)' }}>
                                
                                {/* Student Name */}
                                <td style={{ padding: '1rem 1.25rem', fontWeight: 700 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #ef4444, #f97316)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.9rem' }}>
                                      {s.name ? s.name.charAt(0).toUpperCase() : '?'}
                                    </div>
                                    <div>
                                      <div style={{ color: 'var(--text-primary)' }}>{s.name}</div>
                                      <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>@{s.username}</div>
                                    </div>
                                  </div>
                                </td>

                                {/* Group */}
                                <td style={{ padding: '1rem 1.25rem' }}>
                                  <span style={{ background: 'rgba(255, 255, 255, 0.06)', padding: '4px 10px', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 600 }}>
                                    {s.groupName}
                                  </span>
                                </td>

                                {/* LeetCode Link */}
                                <td style={{ padding: '1rem 1.25rem' }}>
                                  <a 
                                    href={s.leetcode} 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    style={{ color: 'var(--accent-indigo)', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px', wordBreak: 'break-all', maxWidth: '220px' }}
                                  >
                                    <span>{s.leetcode}</span>
                                    <ExternalLink size={13} />
                                  </a>
                                </td>

                                {/* Detected Issue Badges */}
                                <td style={{ padding: '1rem 1.25rem' }}>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {s.flags.map(f => (
                                      <span key={f.type} className={`flag-pill flag-pill-${f.severity}`}>
                                        {f.label}
                                      </span>
                                    ))}
                                  </div>
                                </td>

                                {/* Error details */}
                                <td style={{ padding: '1rem 1.25rem', opacity: 0.85, fontSize: '0.8rem', maxWidth: '240px' }}>
                                  {s.errorMessageDetails}
                                </td>

                                {/* Last Synced */}
                                <td style={{ padding: '1rem 1.25rem', opacity: 0.6, fontSize: '0.78rem' }}>
                                  {s.lastSynced ? new Date(s.lastSynced).toLocaleString() : 'Never Synced'}
                                </td>

                                {/* Quick Actions */}
                                <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                    
                                    <button 
                                      className="btn btn-secondary" 
                                      style={{ padding: '0.35rem 0.65rem' }} 
                                      onClick={() => handleSyncSingleStudent(s.username)}
                                      title="Re-Sync Profile"
                                    >
                                      <RefreshCw size={14} />
                                      <span>Re-Sync</span>
                                    </button>

                                    <button 
                                      className="btn btn-secondary" 
                                      style={{ padding: '0.35rem 0.65rem' }}
                                      onClick={() => setEditingStudent({
                                        groupId: s.groupId,
                                        username: s.username,
                                        name: s.name,
                                        leetcode: s.leetcode
                                      })}
                                      title="Edit Student Link / Name"
                                    >
                                      <Edit2 size={14} />
                                      <span>Edit</span>
                                    </button>

                                    <button 
                                      className="btn btn-danger" 
                                      style={{ padding: '0.35rem 0.65rem' }}
                                      onClick={() => handleDeleteStudent(s.groupId, s.username)}
                                      title="Remove Student Profile"
                                    >
                                      <Trash2 size={14} />
                                    </button>

                                  </div>
                                </td>

                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                </div>
              );
            })()}

            {/* VIEW: SYSTEM SETTINGS */}
            {currentView === 'settings' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '640px' }}>
                
                {/* Theme Settings */}
                <div className="glass" style={{ padding: '2rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div>
                    <h3 style={{ margin: '0 0 0.5rem 0', fontWeight: 700 }}>Appearance & Themes</h3>
                    <p style={{ margin: 0, opacity: 0.6, fontSize: '0.85rem' }}>Select the theme mode of the tracker. Each theme features custom accent highlights and matching sidebar styling.</p>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', width: '100%' }}>
                    <button 
                      className={`btn ${(theme === 'theme-cyber-red' || theme === 'theme-red-black') ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff1744', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-cyber-red')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Cyber Red & Black 🔥</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Neon Crimson HUD / Stealth Black</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-purple-cyan' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #7c3aed', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-purple-cyan')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Neon Purple + Cyan</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Futuristic AI / Cyberpunk</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-pink-blue' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff2e88', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-pink-blue')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Hot Pink + Blue</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Energetic / Startup vibe</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-green-black' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #a3ff12', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-green-black')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Lime Green + Black</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Hacker / High Contrast</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-orange-violet' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff7a00', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-orange-violet')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Orange + Violet</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Bold & Vibrant</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-turquoise-coral' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #00d4c6', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-turquoise-coral')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Turquoise + Coral</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Fresh & Playful</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-magenta-yellow' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #d500f9', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-magenta-yellow')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Magenta + Yellow</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Pop-art & Trendy</span>
                    </button>
                    
                    {/* New Theme presets */}
                    <button 
                      className={`btn ${theme === 'theme-mint-pink' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #00f5a0', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-mint-pink')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Mint Green + Pink 🌴</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Fresh, Playful, Modern</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-cobalt-orange' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #2563eb', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-cobalt-orange')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Cobalt + Orange ⚡</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Bold, High Contrast</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-aqua-red' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #00e6d0', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-aqua-red')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Aqua + Red Orange 🌊</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Clean & Energetic</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-lavender-lime' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #a855f7', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-lavender-lime')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Lavender + Lime 🍭</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Creative & Vibrant</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-crimson-cyan' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #e11d48', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-crimson-cyan')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Crimson + Cyan 💎</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Premium, Futuristic</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-yellow-teal' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #d9ff00', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-yellow-teal')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Yellow + Deep Teal 🟡</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Unique & Eye-catching</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-coral-mint' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff6b6b', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-coral-mint')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Coral + Mint 🪸</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Youthful & Energetic</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-gold-blue' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ffc300', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-gold-blue')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Gold + Electric Blue 👑</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Luxury & Modern</span>
                    </button>

                    {/* Light Dashboard Themes */}
                    <button 
                      className={`btn ${theme === 'theme-peach-aqua' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff8a65', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-peach-aqua')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Peach + Aqua 🧡</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Fresh & Playful (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-bubblegum-sky' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff4fa3', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-bubblegum-sky')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Bubblegum + Sky Blue 💖</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Modern Gen-Z (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-orange-mint' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff7b00', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-orange-mint')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Orange + Mint 🍊</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Super Funky (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-blue-lemon' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #2962ff', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-blue-lemon')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Blue + Lemon 💙💛</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Bold & Clean (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-coral-lavender' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff6b81', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-coral-lavender')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Coral + Lavender 🪸</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Elegant & Colorful (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-neon-cyan' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #8dff2f', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-neon-cyan')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Neon Green + Cyan 🟢</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Cyber-funky (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-red-turquoise' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #ff4d4d', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-red-turquoise')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Red + Turquoise 🔥</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>High Contrast (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-purple-lime' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #7c3aed', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-purple-lime')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>Purple + Lime 💜🟢</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>Trendy (Light)</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-yellow-blue' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #FFD60A', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-yellow-blue')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>1. Sunshine Yellow + Blue 🟡🔵</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>Primary #FFD60A • UI #007AFF • Accent #FF3B30 • Background #FFF7D1</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-orange-cyan' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #FF6B00', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-orange-cyan')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>2. Pop Orange + Cyan 🟠🩵🩷</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>Primary #FF6B00 • Cyan #00D9FF • Magenta #FF1493 • Cream #FFF05A</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-purple-lime-pink' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #8B5CF6', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-purple-lime-pink')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>3. Electric Purple + Lime 🟣🟢🩷</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>Purple #8B5CF6 • Lime #B8F500 • Pink #FF3D81 • Yellow #FFE600</span>
                    </button>
                    <button 
                      className={`btn ${theme === 'theme-pink-orange-teal' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ borderLeft: '4px solid #FF4FA3', textAlign: 'left', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
                      onClick={() => setTheme('theme-pink-orange-teal')}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>4. Hot Pink + Orange + Teal 🩷🟠🟦</strong>
                      <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>Hot Pink #FF4FA3 • Orange #FF7A00 • Teal #00C2D7 • Yellow #FFE14A</span>
                    </button>
                  </div>
                </div>

                <div className="glass" style={{ padding: '2rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  
                  <div>
                    <h3 style={{ margin: '0 0 0.5rem 0', fontWeight: 700 }}>Data Storage & Sync settings</h3>
                    <p style={{ margin: 0, opacity: 0.6, fontSize: '0.85rem' }}>Manage database sync operations and clean cached LeetCode query records.</p>
                  </div>

                  <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.9rem' }}>Background Sync Status</strong>
                      <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>Current active daemon sync operation status.</span>
                    </div>
                    <span className="badge-row-tag solved" style={{ textTransform: 'capitalize' }}>
                      {syncStatus.status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1.25rem' }}>
                    <button className="btn btn-primary" onClick={handleSyncAll}>
                      Force Complete Synchronization
                    </button>
                    
                    <button 
                      className="btn btn-secondary"
                      onClick={() => {
                        if (confirm('Clear local caches and re-download student profiles?')) {
                          showToast('Refreshing caches...', 'info');
                          fetchData();
                        }
                      }}
                    >
                      Clear Query Cache
                    </button>
                  </div>

                  <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
                    <strong style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.5rem' }}>Active Database Mode</strong>
                    <div className="glass" style={{ padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.85rem' }}>
                      Database Backend: <strong>Local JSON Database File (`db.json`)</strong>
                    </div>
                  </div>

                </div>

              </div>
            )}

          </div>
        )}

      </main>

      {/* FLOATING TOASTS NOTIFICATION PANEL */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.type === 'error' && <AlertCircle size={16} style={{ color: 'var(--accent-rose)' }} />}
            {toast.type === 'info' && <HelpCircle size={16} style={{ color: 'var(--accent-indigo)' }} />}
            {toast.type === 'success' && <CheckCircle2 size={16} style={{ color: 'var(--accent-emerald)' }} />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="mobile-bottom-nav">
        <button 
          className={`mobile-nav-btn ${currentView === 'dashboard' ? 'active' : ''}`}
          onClick={() => { setCurrentView('dashboard'); setSelectedStudent(null); }}
        >
          <BarChart2 size={20} />
          <span>Dashboard</span>
        </button>
        <button 
          className={`mobile-nav-btn ${currentView === 'groups' ? 'active' : ''}`}
          onClick={() => { setCurrentView('groups'); setSelectedStudent(null); }}
        >
          <Users size={20} />
          <span>Groups</span>
        </button>
        <button 
          className={`mobile-nav-btn ${currentView === 'problems' ? 'active' : ''}`}
          onClick={() => { setCurrentView('problems'); setSelectedStudent(null); }}
        >
          <BookOpen size={20} />
          <span>Problems</span>
        </button>
        <button 
          className={`mobile-nav-btn ${currentView === 'notifications' ? 'active' : ''}`}
          onClick={() => { setCurrentView('notifications'); setSelectedStudent(null); }}
        >
          <Bell size={20} />
          <span>Activity</span>
        </button>
        <button 
          className={`mobile-nav-btn ${currentView === 'errors' ? 'active' : ''}`}
          onClick={() => { setCurrentView('errors'); setSelectedStudent(null); }}
        >
          <AlertTriangle size={20} />
          <span>Errors</span>
        </button>
        <button 
          className={`mobile-nav-btn ${currentView === 'settings' ? 'active' : ''}`}
          onClick={() => { setCurrentView('settings'); setSelectedStudent(null); }}
        >
          <Settings size={20} />
          <span>Settings</span>
        </button>
      </nav>

      {/* MOBILE FLOATING ACTION BUTTON */}
      {(currentView === 'dashboard' || currentView === 'groups' || currentView === 'problems') && (
        <button 
          className="mobile-fab" 
          title="Quick Add"
          onClick={() => {
            if (currentView === 'problems') {
              setShowAddProblem(true);
            } else if (currentView === 'groups') {
              setShowAddGroup(true);
            } else {
              setShowAddProblem(true);
            }
          }}
        >
          <Plus size={26} />
        </button>
      )}

    </div>
  );
}

