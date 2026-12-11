const LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql';

const HEADERS = {
  'Content-Type': 'application/json',
  'Referer': 'https://leetcode.com',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
};

/**
 * Execute a GraphQL query on LeetCode.
 */
async function executeQuery(query, variables = {}) {
  const response = await fetch(LEETCODE_GRAPHQL_URL, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10000) // 10s timeout
  });

  if (!response.ok) {
    throw new Error(`LeetCode GraphQL error: HTTP ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  if (result.errors) {
    throw new Error(`GraphQL Errors: ${result.errors.map(e => e.message).join(', ')}`);
  }
  return result.data;
}

/**
 * Fetches user profile stats (solved count per difficulty, ranking, reputation, avatar, submission calendar).
 * Returns null if user is not found.
 */
export async function fetchUserProfile(username) {
  const query = `
    query userProfile($username: String!) {
      matchedUser(username: $username) {
        username
        profile {
          realName
          userAvatar
          ranking
          reputation
        }
        submitStats: submitStatsGlobal {
          acSubmissionNum {
            difficulty
            count
            submissions
          }
          totalSubmissionNum {
            difficulty
            count
            submissions
          }
        }
        submissionCalendar
      }
    }
  `;

  try {
    const data = await executeQuery(query, { username });
    if (!data || !data.matchedUser) {
      return null;
    }
    return data.matchedUser;
  } catch (error) {
    console.error(`Error fetching profile for user ${username}:`, error.message);
    throw error;
  }
}

/**
 * Fetches the user's recent accepted submissions.
 * Returns empty array if none found or user not found.
 */
export async function fetchRecentAcceptedSubmissions(username, limit = 20) {
  const query = `
    query recentAcSubmissions($username: String!, $limit: Int!) {
      recentAcSubmissionList(username: $username, limit: $limit) {
        id
        title
        titleSlug
        timestamp
      }
    }
  `;

  try {
    const data = await executeQuery(query, { username, limit });
    return data?.recentAcSubmissionList || [];
  } catch (error) {
    console.error(`Error fetching recent AC submissions for user ${username}:`, error.message);
    return [];
  }
}

/**
 * Fetches the user's recent submissions of all statuses (WA, TLE, AC).
 */
export async function fetchUserRecentSubmissions(username, limit = 20) {
  const query = `
    query recentSubmissions($username: String!, $limit: Int!) {
      recentSubmissionList(username: $username, limit: $limit) {
        id
        title
        titleSlug
        timestamp
        statusDisplay
        lang
        runtime
        memory
      }
    }
  `;

  try {
    const data = await executeQuery(query, { username, limit });
    return data?.recentSubmissionList || [];
  } catch (error) {
    console.error(`Error fetching recent submissions for user ${username}:`, error.message);
    return [];
  }
}

/**
 * Fetches problem details (title, difficulty) by slug.
 */
export async function fetchProblemDetails(titleSlug) {
  const query = `
    query questionData($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        questionId
        questionFrontendId
        title
        titleSlug
        difficulty
      }
    }
  `;

  try {
    const data = await executeQuery(query, { titleSlug });
    if (!data || !data.question) {
      return null;
    }
    return data.question;
  } catch (error) {
    console.error(`Error fetching details for problem ${titleSlug}:`, error.message);
    throw error;
  }
}

