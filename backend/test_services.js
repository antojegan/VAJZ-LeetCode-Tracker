import { fetchUserProfile, fetchRecentAcceptedSubmissions, fetchProblemDetails } from './leetcodeService.js';

async function verify() {
  console.log("=== VERIFYING LEETCODE GRAPHQL SERVICES ===");
  
  try {
    console.log("1. Fetching user profile for 'wisdompeak'...");
    const profile = await fetchUserProfile('wisdompeak');
    console.log("Profile Result:", profile ? "Success" : "Failed");
    if (profile) {
      console.log("- Username:", profile.username);
      console.log("- Solved stats count:", profile.submitStats?.acSubmissionNum?.length);
    }
  } catch (err) {
    console.error("Profile Fetch Error:", err.message);
  }

  try {
    console.log("\n2. Fetching recent accepted submissions for 'wisdompeak'...");
    const subs = await fetchRecentAcceptedSubmissions('wisdompeak', 5);
    console.log("Submissions Result:", subs ? "Success" : "Failed");
    if (subs) {
      console.log("- Count retrieved:", subs.length);
      if (subs.length > 0) {
        console.log("- First submission:", subs[0].title, `(${subs[0].titleSlug})`);
      }
    }
  } catch (err) {
    console.error("Submissions Fetch Error:", err.message);
  }

  try {
    console.log("\n3. Fetching problem details for 'two-sum'...");
    const prob = await fetchProblemDetails('two-sum');
    console.log("Problem Result:", prob ? "Success" : "Failed");
    if (prob) {
      console.log("- Title:", prob.title);
      console.log("- Difficulty:", prob.difficulty);
    }
  } catch (err) {
    console.error("Problem Fetch Error:", err.message);
  }
  
  console.log("\n=== VERIFICATION COMPLETE ===");
}

verify();
