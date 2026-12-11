package com.example.kcleetcode.data

data class Student(
    val id: String = "",
    val name: String = "",
    val username: String = "",
    val groupName: String = "General",
    val leetcodeUrl: String = "",
    val completedProblems: List<String> = emptyList(),
    val totalSolved: Int = 0,
    val easySolved: Int = 0,
    val mediumSolved: Int = 0,
    val hardSolved: Int = 0,
    val completionRate: Float = 0.0f
)

data class ProblemAssignment(
    val id: String = "",
    val date: String = "",
    val questions: List<String> = emptyList(),
    val targetGroups: List<String> = emptyList()
)

data class Group(
    val id: String = "",
    val name: String = ""
)

data class SummaryStats(
    val totalUsers: Int = 0,
    val totalProblems: Int = 0,
    val overallCompletionRate: Float = 0.0f
)
