package com.example.kcleetcode.data

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

class FirebaseRepository {

    private val _students = MutableStateFlow<List<Student>>(
        emptyList()
    )

    private val _problems = MutableStateFlow<List<ProblemAssignment>>(
        listOf(
            ProblemAssignment(
                id = "p1",
                date = "2026-07-01",
                questions = listOf("https://leetcode.com/problems/power-of-two/description/", "https://leetcode.com/problems/power-of-four/description/"),
                targetGroups = listOf("All")
            ),
            ProblemAssignment(
                id = "p2",
                date = "2026-07-03",
                questions = listOf("https://leetcode.com/problems/bulb-switcher/description/", "https://leetcode.com/problems/difference-between-element-sum-and-digit-sum-of-an-array/description/"),
                targetGroups = listOf("All")
            ),
            ProblemAssignment(
                id = "p3",
                date = "2026-07-06",
                questions = listOf("https://leetcode.com/problems/add-digits/description/", "https://leetcode.com/problems/count-odd-numbers-in-an-interval-range/description/"),
                targetGroups = listOf("All")
            ),
            ProblemAssignment(
                id = "p4",
                date = "2026-07-08",
                questions = listOf("https://leetcode.com/problems/missing-number/", "https://leetcode.com/problems/perfect-number/"),
                targetGroups = listOf("All")
            ),
            ProblemAssignment(
                id = "p5",
                date = "2026-07-10",
                questions = listOf("https://leetcode.com/problems/reverse-integer/description/", "https://leetcode.com/problems/number-of-common-factors/description/"),
                targetGroups = listOf("All")
            ),
            ProblemAssignment(
                id = "p6",
                date = "2026-07-14",
                questions = listOf("https://leetcode.com/problems/integer-to-roman/description/", "https://leetcode.com/problems/roman-to-integer/description/"),
                targetGroups = listOf("All")
            ),
            ProblemAssignment(
                id = "p7",
                date = "2026-07-15",
                questions = listOf("https://leetcode.com/problems/factorial-trailing-zeroes/description/", "https://leetcode.com/problems/happy-number/description/"),
                targetGroups = listOf("All")
            ),
            ProblemAssignment(
                id = "p8",
                date = "2026-07-20",
                questions = listOf("https://leetcode.com/problems/find-the-duplicate-number/", "https://leetcode.com/problems/prime-number-of-set-bits-in-binary-representation/"),
                targetGroups = listOf("All")
            )
        )
    )

    private val _groups = MutableStateFlow<List<Group>>(
        listOf(
            Group(id = "g1", name = "General")
        )
    )

    fun getStudents(): Flow<List<Student>> = _students.asStateFlow()
    fun getProblems(): Flow<List<ProblemAssignment>> = _problems.asStateFlow()
    fun getGroups(): Flow<List<Group>> = _groups.asStateFlow()

    fun addStudent(student: Student) {
        _students.value = _students.value + student
    }

    fun addProblem(problem: ProblemAssignment) {
        _problems.value = _problems.value + problem
    }

    fun addGroup(group: Group) {
        _groups.value = _groups.value + group
    }
}
