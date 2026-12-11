import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// --- MONGOOSE SCHEMAS (used when MongoDB is running) ---

const StudentProblemStatusSchema = new mongoose.Schema({
  titleSlug: { type: String, required: true },
  status: { type: String, enum: ['Solved', 'Attempted', 'Not Solved'], default: 'Not Solved' },
  completedDate: { type: Date, default: null },
  submissionCount: { type: Number, default: 0 },
  runtime: { type: String, default: 'N/A' },
  memory: { type: String, default: 'N/A' }
}, { _id: false });

const StudentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  leetcode: { type: String, required: true },
  username: { type: String, required: true, index: true },
  totalSolved: { type: Number, default: 0 },
  easySolved: { type: Number, default: 0 },
  mediumSolved: { type: Number, default: 0 },
  hardSolved: { type: Number, default: 0 },
  acceptanceRate: { type: Number, default: 0 },
  ranking: { type: Number, default: 0 },
  avatar: { type: String, default: '' },
  currentStreak: { type: Number, default: 0 },
  submissionCalendar: { type: String, default: '{}' },
  completedProblems: { type: [String], default: [] },
  assignedProblemStatus: [StudentProblemStatusSchema],
  lastSynced: { type: Date, default: null },
  syncError: { type: String, default: null },
  lastSyncStatus: { type: String, enum: ['success', 'error', 'pending'], default: 'pending' },
  errorType: { type: String, default: null }
});

const GroupSchema = new mongoose.Schema({
  groupName: { type: String, required: true, unique: true, trim: true },
  students: [StudentSchema]
}, { timestamps: true });

const ProblemSchema = new mongoose.Schema({
  date: { type: String, required: true, index: true }, // YYYY-MM-DD
  questions: { type: [String], default: [] }, // Question URLs or Slugs
  groupIds: { type: [String], default: [] } // Targeted group IDs (empty = All Groups)
}, { timestamps: true });

const QuestionCacheSchema = new mongoose.Schema({
  title: { type: String, required: true },
  titleSlug: { type: String, required: true, unique: true, index: true },
  difficulty: { type: String, required: true, enum: ['Easy', 'Medium', 'Hard'] },
  url: { type: String, required: true }
});

const SyncJobSchema = new mongoose.Schema({
  status: { type: String, required: true, enum: ['idle', 'running', 'completed', 'failed'], default: 'idle' },
  progress: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  errorMessage: { type: String, default: null }
});

const MongooseGroup = mongoose.model('Group', GroupSchema);
const MongooseProblem = mongoose.model('Problem', ProblemSchema);
const MongooseQuestionCache = mongoose.model('QuestionCache', QuestionCacheSchema);
const MongooseSyncJob = mongoose.model('SyncJob', SyncJobSchema);

// --- LOCAL JSON DATABASE FALLBACK IMPLEMENTATION ---
const DB_FILE = path.resolve(process.env.VAJZ_DATA_FILE || 'db.json');

function initDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ groups: [], problems: [], questionCache: [], syncjobs: [] }, null, 2));
    return;
  }

  // Automatic Data Migration Routine
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const data = JSON.parse(raw);
    
    // Check if db is using the old flat "users" schema
    if (data.users && !data.groups) {
      console.log('--- DETECTED OLD FLAT DATA STRUCTURE. INITIATING MIGRATION TO COHORT GROUPS ---');
      
      // 1. Create a default group "BCA A"
      const defaultGroup = {
        _id: 'group_bca_a',
        groupName: 'BCA A',
        students: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // 2. Map old flat users to BCA A students
      data.users.forEach(oldUser => {
        defaultGroup.students.push({
          name: oldUser.username ? oldUser.username.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : 'Student',
          leetcode: oldUser.profileUrl || `https://leetcode.com/u/${oldUser.username}/`,
          username: oldUser.username || 'unknown',
          totalSolved: oldUser.totalSolved || 0,
          easySolved: oldUser.easySolved || 0,
          mediumSolved: oldUser.mediumSolved || 0,
          hardSolved: oldUser.hardSolved || 0,
          acceptanceRate: 0,
          ranking: 0,
          avatar: '',
          currentStreak: 0,
          submissionCalendar: '{}',
          completedProblems: oldUser.completedProblems || [],
          assignedProblemStatus: [],
          lastSynced: oldUser.lastSynced || null
        });
      });

      // 3. Port old problems list to a default assignment (dated today "2026-07-03")
      const todayStr = '2026-07-03';
      const defaultAssignment = {
        _id: 'prob_default',
        date: todayStr,
        questions: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const cacheList = [];

      if (data.problems && data.problems.length > 0) {
        data.problems.forEach(oldProb => {
          const url = oldProb.url || `https://leetcode.com/problems/${oldProb.titleSlug}/`;
          defaultAssignment.questions.push(url);
          
          cacheList.push({
            title: oldProb.title,
            titleSlug: oldProb.titleSlug,
            difficulty: oldProb.difficulty,
            url: url
          });
        });
      }

      // Assemble new structure
      const migratedData = {
        groups: [
          defaultGroup,
          { _id: 'group_bca_b', groupName: 'BCA B', students: [] },
          { _id: 'group_python', groupName: 'Python Batch', students: [] },
          { _id: 'group_java', groupName: 'Java Batch', students: [] }
        ],
        problems: defaultAssignment.questions.length > 0 ? [defaultAssignment] : [],
        questionCache: cacheList,
        syncjobs: data.syncjobs || []
      };

      fs.writeFileSync(DB_FILE, JSON.stringify(migratedData, null, 2));
      console.log('--- DATABASE MIGRATION COMPLETED SUCCESSFULLY ---');
    }

    // Ensure all problems in existing DB have groupIds array
    let updated = false;
    if (data.problems) {
      data.problems.forEach(p => {
        if (!p.groupIds) {
          p.groupIds = [];
          updated = true;
        }
      });
    }
    if (updated) {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    }
  } catch (err) {
    console.error('Error migrating local JSON db:', err);
  }
}

function readData() {
  initDb();
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    return { groups: [], problems: [], questionCache: [], syncjobs: [] };
  }
}

function writeData(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

class JSONQuery {
  constructor(promise) {
    this.promise = promise;
  }
  then(onfulfilled, onrejected) {
    return this.promise.then(onfulfilled, onrejected);
  }
  sort(options) {
    return this;
  }
}

class JSONDocument {
  constructor(collection, data) {
    this._collection = collection;
    Object.assign(this, data);
    if (!this._id) {
      this._id = Math.random().toString(36).substring(2, 9);
    }
  }

  async save() {
    const data = readData();
    const list = data[this._collection];
    
    const index = list.findIndex(item => {
      if (item._id === this._id) return true;
      if (this._collection === 'groups' && this.groupName && item.groupName === this.groupName) return true;
      if (this._collection === 'questionCache' && this.titleSlug && item.titleSlug === this.titleSlug) return true;
      return false;
    });

    const plainObj = {};
    for (const key of Object.keys(this)) {
      if (key !== '_collection') {
        plainObj[key] = this[key];
      }
    }

    if (index !== -1) {
      list[index] = { ...list[index], ...plainObj };
    } else {
      list.push(plainObj);
    }

    writeData(data);
    return this;
  }
}

const JSONModel = {
  Group: {
    find: async () => {
      const data = readData();
      return data.groups || [];
    },
    findOne: async (filter = {}) => {
      const data = readData();
      let found = null;
      if (filter._id) {
        found = data.groups.find(g => g._id === filter._id);
      } else if (filter.groupName) {
        found = data.groups.find(g => g.groupName === filter.groupName);
      } else if (filter['students.username']) {
        found = data.groups.find(g => g.students.some(s => s.username === filter['students.username']));
      }
      return found ? new JSONDocument('groups', found) : null;
    },
    findOneAndUpdate: async (filter = {}, update = {}) => {
      const data = readData();
      let groupIndex = -1;
      
      if (filter._id) {
        groupIndex = data.groups.findIndex(g => g._id === filter._id);
      } else if (filter.groupName) {
        groupIndex = data.groups.findIndex(g => g.groupName === filter.groupName);
      }
      
      if (groupIndex !== -1) {
        const group = data.groups[groupIndex];
        // Handle set operations or modifications
        if (update.$set) {
          Object.assign(group, update.$set);
        }
        data.groups[groupIndex] = group;
        writeData(data);
        return new JSONDocument('groups', group);
      }
      return null;
    },
    findOneAndDelete: async (filter = {}) => {
      const data = readData();
      let index = -1;
      if (filter._id) {
        index = data.groups.findIndex(g => g._id === filter._id);
      } else if (filter.groupName) {
        index = data.groups.findIndex(g => g.groupName === filter.groupName);
      }
      if (index !== -1) {
        const deleted = data.groups.splice(index, 1)[0];
        writeData(data);
        return deleted;
      }
      return null;
    },
    create: (data) => new JSONDocument('groups', data)
  },
  Problem: {
    find: async () => {
      const data = readData();
      return data.problems || [];
    },
    findOne: async (filter = {}) => {
      const data = readData();
      let found = null;
      if (filter._id) {
        found = data.problems.find(p => p._id === filter._id);
      } else if (filter.date) {
        found = data.problems.find(p => p.date === filter.date);
      }
      return found ? new JSONDocument('problems', found) : null;
    },
    findOneAndDelete: async (filter = {}) => {
      const data = readData();
      let index = -1;
      if (filter._id) {
        index = data.problems.findIndex(p => p._id === filter._id);
      } else if (filter.date) {
        index = data.problems.findIndex(p => p.date === filter.date);
      }
      if (index !== -1) {
        const deleted = data.problems.splice(index, 1)[0];
        writeData(data);
        return deleted;
      }
      return null;
    },
    create: (data) => new JSONDocument('problems', data)
  },
  QuestionCache: {
    find: async () => {
      const data = readData();
      return data.questionCache || [];
    },
    findOne: async (filter = {}) => {
      const data = readData();
      let found = null;
      if (filter.titleSlug) {
        found = data.questionCache.find(q => q.titleSlug === filter.titleSlug);
      }
      return found ? new JSONDocument('questionCache', found) : null;
    },
    create: (data) => new JSONDocument('questionCache', data)
  },
  SyncJob: {
    findOne: (filter = {}) => {
      const promise = (async () => {
        const data = readData();
        if (filter.status) {
          const found = data.syncjobs.find(j => j.status === filter.status);
          return found ? new JSONDocument('syncjobs', found) : null;
        }
        if (data.syncjobs.length === 0) return null;
        const sorted = [...data.syncjobs].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
        return new JSONDocument('syncjobs', sorted[0]);
      })();
      return new JSONQuery(promise);
    },
    create: (data) => new JSONDocument('syncjobs', data)
  }
};

// --- CONDITIONAL MODEL EXPORTS ---

export const Group = function(data) {
  if (global.useJsonDb) return JSONModel.Group.create(data);
  return new MongooseGroup(data);
};
Group.find = (filter) => global.useJsonDb ? JSONModel.Group.find(filter) : MongooseGroup.find(filter);
Group.findOne = (filter) => global.useJsonDb ? JSONModel.Group.findOne(filter) : MongooseGroup.findOne(filter);
Group.findOneAndUpdate = (filter, update) => global.useJsonDb ? JSONModel.Group.findOneAndUpdate(filter, update) : MongooseGroup.findOneAndUpdate(filter, update);
Group.findOneAndDelete = (filter) => global.useJsonDb ? JSONModel.Group.findOneAndDelete(filter) : MongooseGroup.findOneAndDelete(filter);

export const Problem = function(data) {
  if (global.useJsonDb) return JSONModel.Problem.create(data);
  return new MongooseProblem(data);
};
Problem.find = (filter) => global.useJsonDb ? JSONModel.Problem.find(filter) : MongooseProblem.find(filter);
Problem.findOne = (filter) => global.useJsonDb ? JSONModel.Problem.findOne(filter) : MongooseProblem.findOne(filter);
Problem.findOneAndDelete = (filter) => global.useJsonDb ? JSONModel.Problem.findOneAndDelete(filter) : MongooseProblem.findOneAndDelete(filter);

export const QuestionCache = function(data) {
  if (global.useJsonDb) return JSONModel.QuestionCache.create(data);
  return new MongooseQuestionCache(data);
};
QuestionCache.find = (filter) => global.useJsonDb ? JSONModel.QuestionCache.find(filter) : MongooseQuestionCache.find(filter);
QuestionCache.findOne = (filter) => global.useJsonDb ? JSONModel.QuestionCache.findOne(filter) : MongooseQuestionCache.findOne(filter);

export const SyncJob = function(data) {
  if (global.useJsonDb) return JSONModel.SyncJob.create(data);
  return new MongooseSyncJob(data);
};
SyncJob.findOne = (filter) => global.useJsonDb ? JSONModel.SyncJob.findOne(filter) : MongooseSyncJob.findOne(filter);

