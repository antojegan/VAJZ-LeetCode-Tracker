package com.example.kcleetcode.ui.main

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.kcleetcode.data.FirebaseRepository
import com.example.kcleetcode.data.Group
import com.example.kcleetcode.data.ProblemAssignment
import com.example.kcleetcode.data.Student

enum class BottomTab {
    DASHBOARD, GROUPS, PROBLEMS, LEADERBOARD, SETTINGS
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainScreen(
    repository: FirebaseRepository = remember { FirebaseRepository() }
) {
    var selectedTab by remember { mutableStateOf(BottomTab.DASHBOARD) }
    var searchQuery by remember { mutableStateOf("") }
    var selectedStudentForDetail by remember { mutableStateOf<Student?>(null) }

    val students by repository.getStudents().collectAsState(initial = emptyList())
    val problems by repository.getProblems().collectAsState(initial = emptyList())
    val groups by repository.getGroups().collectAsState(initial = emptyList())

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Code,
                            contentDescription = "Logo",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.padding(end = 8.dp)
                        )
                        Text(
                            text = "KC LeetCode Mobile",
                            fontWeight = FontWeight.Bold,
                            fontSize = 20.sp
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant
                )
            )
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = selectedTab == BottomTab.DASHBOARD,
                    onClick = { selectedTab = BottomTab.DASHBOARD },
                    icon = { Icon(Icons.Default.Dashboard, contentDescription = "Dashboard") },
                    label = { Text("Dashboard") }
                )
                NavigationBarItem(
                    selected = selectedTab == BottomTab.GROUPS,
                    onClick = { selectedTab = BottomTab.GROUPS },
                    icon = { Icon(Icons.Default.Group, contentDescription = "Groups") },
                    label = { Text("Groups") }
                )
                NavigationBarItem(
                    selected = selectedTab == BottomTab.PROBLEMS,
                    onClick = { selectedTab = BottomTab.PROBLEMS },
                    icon = { Icon(Icons.Default.Book, contentDescription = "Problems") },
                    label = { Text("Problems") }
                )
                NavigationBarItem(
                    selected = selectedTab == BottomTab.LEADERBOARD,
                    onClick = { selectedTab = BottomTab.LEADERBOARD },
                    icon = { Icon(Icons.Default.EmojiEvents, contentDescription = "Ranks") },
                    label = { Text("Ranks") }
                )
                NavigationBarItem(
                    selected = selectedTab == BottomTab.SETTINGS,
                    onClick = { selectedTab = BottomTab.SETTINGS },
                    icon = { Icon(Icons.Default.Settings, contentDescription = "Settings") },
                    label = { Text("Settings") }
                )
            }
        }
    ) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .background(MaterialTheme.colorScheme.background)
        ) {
            when (selectedTab) {
                BottomTab.DASHBOARD -> DashboardContent(students, problems, searchQuery, { searchQuery = it }, { selectedStudentForDetail = it })
                BottomTab.GROUPS -> GroupsContent(groups, students)
                BottomTab.PROBLEMS -> ProblemsContent(problems)
                BottomTab.LEADERBOARD -> LeaderboardContent(students)
                BottomTab.SETTINGS -> SettingsContent(students.size, problems.size)
            }

            // Student Detail Modal Dialog Sheet
            selectedStudentForDetail?.let { student ->
                StudentDetailDialog(student = student, problems = problems, onDismiss = { selectedStudentForDetail = null })
            }
        }
    }
}

@Composable
fun DashboardContent(
    students: List<Student>,
    problems: List<ProblemAssignment>,
    searchQuery: String,
    onSearchChange: (String) -> Unit,
    onStudentClick: (Student) -> Unit
) {
    val filteredStudents = remember(students, searchQuery) {
        if (searchQuery.isBlank()) students
        else students.filter {
            it.name.contains(searchQuery, ignoreCase = true) ||
                    it.username.contains(searchQuery, ignoreCase = true)
        }
    }

    val topPerformer = remember(students) { students.maxByOrNull { it.totalSolved } }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            // Metric Cards Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MetricCard("Active Profiles", "${students.size}", Icons.Default.Person, Modifier.weight(1f))
                MetricCard("Assignments", "${problems.size}", Icons.Default.Book, Modifier.weight(1f))
                MetricCard("Top Solved", "${topPerformer?.totalSolved ?: 0}", Icons.Default.EmojiEvents, Modifier.weight(1f))
            }
        }

        item {
            // Search Bar
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchChange,
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("Search 46 student profiles...") },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(12.dp)
            )
        }

        items(filteredStudents) { student ->
            StudentCard(student = student, onClick = { onStudentClick(student) })
        }
    }
}

@Composable
fun MetricCard(title: String, value: String, icon: androidx.compose.ui.graphics.vector.ImageVector, modifier: Modifier = Modifier) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            horizontalAlignment = Alignment.Start
        ) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.height(6.dp))
            Text(value, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onPrimaryContainer)
            Text(title, fontSize = 11.sp, color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.7f))
        }
    }
}

@Composable
fun StudentCard(student: Student, onClick: () -> Unit) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        shape = RoundedCornerShape(16.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(student.name, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text("@${student.username} • ${student.groupName}", fontSize = 12.sp, color = Color.Gray)
                }
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.primaryContainer
                ) {
                    Text(
                        text = "${student.totalSolved} Solved",
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Difficulty Pills
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                DifficultyChip("Easy: ${student.easySolved}", Color(0xFF10B981))
                DifficultyChip("Med: ${student.mediumSolved}", Color(0xFFF59E0B))
                DifficultyChip("Hard: ${student.hardSolved}", Color(0xFFEF4444))
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Progress Bar
            LinearProgressIndicator(
                progress = { student.completionRate / 100f },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(RoundedCornerShape(4.dp))
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Assignment Progress", fontSize = 11.sp, color = Color.Gray)
                Text("${student.completionRate.toInt()}%", fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun DifficultyChip(text: String, color: Color) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = color.copy(alpha = 0.15f)
    ) {
        Text(
            text = text,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = color,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
        )
    }
}

@Composable
fun GroupsContent(groups: List<Group>, students: List<Student>) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        items(groups) { group ->
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp)
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.Group, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(28.dp))
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(group.name, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Text("${students.size} Active Students Enrolled", fontSize = 12.sp, color = Color.Gray)
                    }
                }
            }
        }
    }
}

@Composable
fun ProblemsContent(problems: List<ProblemAssignment>) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        items(problems) { problem ->
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Assigned: ${problem.date}", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Surface(shape = RoundedCornerShape(6.dp), color = MaterialTheme.colorScheme.secondaryContainer) {
                            Text("${problem.questions.size} Questions", fontSize = 11.sp, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp))
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    problem.questions.forEach { q ->
                        val slug = if (q.contains("leetcode.com")) q.rstrip("/").split("/").lastOrNull() ?: q else q
                        Text("• $slug", fontSize = 12.sp, color = Color.DarkGray, fontWeight = FontWeight.Medium)
                    }
                }
            }
        }
    }
}

private fun String.rstrip(str: String): String = if (this.endsWith(str)) this.substring(0, this.length - str.length) else this

@Composable
fun LeaderboardContent(students: List<Student>) {
    val sortedStudents = remember(students) { students.sortedByDescending { it.totalSolved } }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        itemsIndexed(sortedStudents) { index, student ->
            val rankColor = when (index) {
                0 -> Color(0xFFFFD700) // Gold
                1 -> Color(0xFFC0C0C0) // Silver
                2 -> Color(0xFFCD7F32) // Bronze
                else -> MaterialTheme.colorScheme.surfaceVariant
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp)
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        shape = CircleShape,
                        color = rankColor,
                        modifier = Modifier.size(36.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text("#${index + 1}", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Color.Black)
                        }
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(student.name, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text("@${student.username}", fontSize = 12.sp, color = Color.Gray)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("${student.totalSolved} solved", fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary, fontSize = 14.sp)
                        Text("E:${student.easySolved} M:${student.mediumSolved} H:${student.hardSolved}", fontSize = 10.sp, color = Color.Gray)
                    }
                }
            }
        }
    }
}

@Composable
fun SettingsContent(totalStudents: Int, totalProblems: Int) {
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Card(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp)) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Backend & Database Sync", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(modifier = Modifier.height(6.dp))
                Text("Backend Mode: Google Firebase (Firestore Database + Realtime Sync)", fontSize = 12.sp, color = Color.Gray)
                Text("Active Student Records: $totalStudents Profiles", fontSize = 12.sp, fontWeight = FontWeight.Medium)
                Text("Active Problem Sets: $totalProblems Assignments", fontSize = 12.sp, fontWeight = FontWeight.Medium)
            }
        }

        Card(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp)) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Mobile App Metadata", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(modifier = Modifier.height(6.dp))
                Text("Version: 1.0.0 (Kotlin Jetpack Compose Native APK)", fontSize = 12.sp, color = Color.Gray)
                Text("Target Android SDK: 36 (Android 15)", fontSize = 12.sp, color = Color.Gray)
            }
        }
    }
}

@Composable
fun StudentDetailDialog(student: Student, problems: List<ProblemAssignment>, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Close") }
        },
        title = {
            Column {
                Text(student.name, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                Text("@${student.username} • ${student.groupName}", fontSize = 12.sp, color = Color.Gray)
            }
        },
        text = {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Total Solved: ${student.totalSolved}", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text("Completion: ${student.completionRate.toInt()}%", fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary, fontSize = 13.sp)
                }

                Spacer(modifier = Modifier.height(10.dp))
                Text("Completed Problems (${student.completedProblems.size}):", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Spacer(modifier = Modifier.height(4.dp))

                LazyColumn(modifier = Modifier.heightIn(max = 200.dp)) {
                    items(student.completedProblems) { prob ->
                        Text("✓ $prob", fontSize = 12.sp, color = Color(0xFF10B981), modifier = Modifier.padding(vertical = 2.dp))
                    }
                }
            }
        },
        shape = RoundedCornerShape(20.dp)
    )
}
