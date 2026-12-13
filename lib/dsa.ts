/**
 * DSA practice by pattern: each pattern lists LeetCode problems in the order to solve them (easy → hard).
 * A problem is written "number|Title|E/M/H" and may add "|slug" when its LeetCode URL slug is not the title slugified.
 * A problem may sit under more than one pattern; progress is kept per problem number, so it shows solved in each.
 */

export type Difficulty = "Easy" | "Medium" | "Hard";
export type DsaProblem = { id: number; title: string; difficulty: Difficulty; url: string };
export type DsaPattern = { slug: string; name: string; when: string; problems: DsaProblem[] };

const DIFF: Record<string, Difficulty> = { E: "Easy", M: "Medium", H: "Hard" };

const slugify = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function problems(rows: string): DsaProblem[] {
  return rows
    .trim()
    .split("\n")
    .map((row) => {
      const [id, title, d, slug] = row.trim().split("|");
      return { id: Number(id), title, difficulty: DIFF[d], url: `https://leetcode.com/problems/${slug ?? slugify(title)}/` };
    });
}

const pattern = (slug: string, name: string, when: string, rows: string): DsaPattern => ({ slug, name, when, problems: problems(rows) });

export const DSA_PATTERNS: DsaPattern[] = [
  pattern(
    "arrays-hashing",
    "Arrays & Hashing",
    "Count, group or look up values in O(1) with a hash map or set.",
    `
    217|Contains Duplicate|E
    242|Valid Anagram|E
    1|Two Sum|E
    49|Group Anagrams|M
    347|Top K Frequent Elements|M
    238|Product of Array Except Self|M
    36|Valid Sudoku|M
    128|Longest Consecutive Sequence|M`,
  ),
  pattern(
    "prefix-sum",
    "Prefix Sum",
    "Range sums and subarray sums equal to a target; pair prefix sums with a hash map.",
    `
    1480|Running Sum of 1d Array|E
    303|Range Sum Query - Immutable|E
    724|Find Pivot Index|E
    560|Subarray Sum Equals K|M
    525|Contiguous Array|M
    523|Continuous Subarray Sum|M
    974|Subarray Sums Divisible by K|M
    304|Range Sum Query 2D - Immutable|M`,
  ),
  pattern(
    "two-pointers",
    "Two Pointers",
    "Sorted arrays, pairs and triplets, in-place partitioning, palindromes.",
    `
    125|Valid Palindrome|E
    283|Move Zeroes|E
    26|Remove Duplicates from Sorted Array|E
    167|Two Sum II - Input Array Is Sorted|M
    15|3Sum|M
    11|Container With Most Water|M
    75|Sort Colors|M
    18|4Sum|M
    42|Trapping Rain Water|H`,
  ),
  pattern(
    "sliding-window",
    "Sliding Window",
    "Longest or shortest contiguous subarray or substring that meets a condition.",
    `
    643|Maximum Average Subarray I|E
    121|Best Time to Buy and Sell Stock|E
    3|Longest Substring Without Repeating Characters|M
    424|Longest Repeating Character Replacement|M
    567|Permutation in String|M
    209|Minimum Size Subarray Sum|M
    438|Find All Anagrams in a String|M
    1004|Max Consecutive Ones III|M
    76|Minimum Window Substring|H
    239|Sliding Window Maximum|H`,
  ),
  pattern(
    "fast-slow-pointers",
    "Fast & Slow Pointers",
    "Cycle detection, the middle of a list, and repeated-state sequences.",
    `
    141|Linked List Cycle|E
    876|Middle of the Linked List|E
    202|Happy Number|E
    234|Palindrome Linked List|E
    142|Linked List Cycle II|M
    287|Find the Duplicate Number|M
    457|Circular Array Loop|M`,
  ),
  pattern(
    "linked-list",
    "Linked List Reversal",
    "Reverse, reorder or merge nodes in place with pointer rewiring.",
    `
    206|Reverse Linked List|E
    21|Merge Two Sorted Lists|E
    92|Reverse Linked List II|M
    19|Remove Nth Node From End of List|M
    24|Swap Nodes in Pairs|M
    143|Reorder List|M
    2|Add Two Numbers|M
    138|Copy List with Random Pointer|M
    25|Reverse Nodes in k-Group|H`,
  ),
  pattern(
    "stack",
    "Stack",
    "Matching brackets, expression evaluation and undoing the most recent item.",
    `
    20|Valid Parentheses|E
    155|Min Stack|M
    150|Evaluate Reverse Polish Notation|M
    71|Simplify Path|M
    394|Decode String|M
    224|Basic Calculator|H`,
  ),
  pattern(
    "monotonic-stack",
    "Monotonic Stack",
    "Next greater or smaller element, spans and histogram areas.",
    `
    496|Next Greater Element I|E
    739|Daily Temperatures|M
    503|Next Greater Element II|M
    901|Online Stock Span|M
    853|Car Fleet|M
    907|Sum of Subarray Minimums|M
    84|Largest Rectangle in Histogram|H
    85|Maximal Rectangle|H`,
  ),
  pattern(
    "binary-search",
    "Binary Search",
    "Sorted or rotated input; halve the search space each step.",
    `
    704|Binary Search|E
    35|Search Insert Position|E
    74|Search a 2D Matrix|M
    34|Find First and Last Position of Element in Sorted Array|M
    153|Find Minimum in Rotated Sorted Array|M
    33|Search in Rotated Sorted Array|M
    162|Find Peak Element|M
    981|Time Based Key-Value Store|M
    4|Median of Two Sorted Arrays|H`,
  ),
  pattern(
    "binary-search-answer",
    "Binary Search on Answer",
    "Minimise the maximum (or maximise the minimum) by testing a candidate answer.",
    `
    69|Sqrt(x)|E|sqrtx
    875|Koko Eating Bananas|M
    1283|Find the Smallest Divisor Given a Threshold|M
    1011|Capacity To Ship Packages Within D Days|M
    1482|Minimum Number of Days to Make m Bouquets|M
    410|Split Array Largest Sum|H`,
  ),
  pattern(
    "intervals",
    "Merge Intervals",
    "Overlapping ranges: sort by start, then merge, insert or count.",
    `
    228|Summary Ranges|E
    56|Merge Intervals|M
    57|Insert Interval|M
    435|Non-overlapping Intervals|M
    452|Minimum Number of Arrows to Burst Balloons|M
    986|Interval List Intersections|M
    1851|Minimum Interval to Include Each Query|H`,
  ),
  pattern(
    "cyclic-sort",
    "Cyclic Sort",
    "Numbers in the range 1..n: put each one at its own index.",
    `
    268|Missing Number|E
    448|Find All Numbers Disappeared in an Array|E
    645|Set Mismatch|E
    442|Find All Duplicates in an Array|M
    287|Find the Duplicate Number|M
    41|First Missing Positive|H`,
  ),
  pattern(
    "tree-dfs",
    "Binary Tree DFS",
    "Recursive depth, paths and subtree results passed up from the children.",
    `
    104|Maximum Depth of Binary Tree|E
    226|Invert Binary Tree|E
    100|Same Tree|E
    572|Subtree of Another Tree|E
    543|Diameter of Binary Tree|E
    110|Balanced Binary Tree|E
    112|Path Sum|E
    113|Path Sum II|M
    437|Path Sum III|M
    236|Lowest Common Ancestor of a Binary Tree|M
    105|Construct Binary Tree from Preorder and Inorder Traversal|M
    124|Binary Tree Maximum Path Sum|H
    297|Serialize and Deserialize Binary Tree|H`,
  ),
  pattern(
    "tree-bfs",
    "Binary Tree BFS",
    "Level-by-level traversal with a queue.",
    `
    637|Average of Levels in Binary Tree|E
    111|Minimum Depth of Binary Tree|E
    102|Binary Tree Level Order Traversal|M
    107|Binary Tree Level Order Traversal II|M
    103|Binary Tree Zigzag Level Order Traversal|M
    199|Binary Tree Right Side View|M
    116|Populating Next Right Pointers in Each Node|M
    662|Maximum Width of Binary Tree|M`,
  ),
  pattern(
    "bst",
    "Binary Search Tree",
    "Use the ordering: in-order traversal is sorted, and each node bounds its subtrees.",
    `
    700|Search in a Binary Search Tree|E
    108|Convert Sorted Array to Binary Search Tree|E
    235|Lowest Common Ancestor of a Binary Search Tree|M
    98|Validate Binary Search Tree|M
    230|Kth Smallest Element in a BST|M
    173|Binary Search Tree Iterator|M
    450|Delete Node in a BST|M`,
  ),
  pattern(
    "heap-top-k",
    "Heap & Top K",
    "The k largest, smallest or most frequent items; repeated access to the extreme.",
    `
    703|Kth Largest Element in a Stream|E
    1046|Last Stone Weight|E
    215|Kth Largest Element in an Array|M
    973|K Closest Points to Origin|M
    347|Top K Frequent Elements|M
    621|Task Scheduler|M
    355|Design Twitter|M`,
  ),
  pattern(
    "two-heaps-k-way",
    "Two Heaps & K-way Merge",
    "Running medians with two heaps; merging k sorted sources with one heap.",
    `
    373|Find K Pairs with Smallest Sums|M
    378|Kth Smallest Element in a Sorted Matrix|M
    23|Merge k Sorted Lists|H
    295|Find Median from Data Stream|H
    480|Sliding Window Median|H
    502|IPO|H
    632|Smallest Range Covering Elements from K Lists|H`,
  ),
  pattern(
    "backtracking",
    "Backtracking",
    "Generate every subset, permutation or combination; prune invalid branches.",
    `
    78|Subsets|M
    90|Subsets II|M
    46|Permutations|M
    47|Permutations II|M
    77|Combinations|M
    39|Combination Sum|M
    40|Combination Sum II|M
    22|Generate Parentheses|M
    17|Letter Combinations of a Phone Number|M
    79|Word Search|M
    131|Palindrome Partitioning|M
    51|N-Queens|H
    37|Sudoku Solver|H`,
  ),
  pattern(
    "graph-traversal",
    "Graph DFS & BFS",
    "Grids and graphs: islands, flood fill, multi-source BFS, shortest steps.",
    `
    733|Flood Fill|E
    200|Number of Islands|M
    695|Max Area of Island|M
    133|Clone Graph|M
    994|Rotting Oranges|M
    542|01 Matrix|M
    417|Pacific Atlantic Water Flow|M
    130|Surrounded Regions|M
    127|Word Ladder|H`,
  ),
  pattern(
    "topological-sort",
    "Topological Sort",
    "Dependencies and ordering in a directed acyclic graph (Kahn's algorithm or DFS).",
    `
    207|Course Schedule|M
    210|Course Schedule II|M
    802|Find Eventual Safe States|M
    310|Minimum Height Trees|M
    2115|Find All Possible Recipes from Given Supplies|M
    329|Longest Increasing Path in a Matrix|H`,
  ),
  pattern(
    "union-find",
    "Union Find",
    "Connected components, merging groups and detecting a redundant edge.",
    `
    547|Number of Provinces|M
    684|Redundant Connection|M
    990|Satisfiability of Equality Equations|M
    1319|Number of Operations to Make Network Connected|M
    721|Accounts Merge|M
    947|Most Stones Removed with Same Row or Column|M`,
  ),
  pattern(
    "shortest-path",
    "Shortest Path & MST",
    "Weighted graphs: Dijkstra, Bellman-Ford, Floyd-Warshall, Prim and Kruskal.",
    `
    743|Network Delay Time|M
    1514|Path with Maximum Probability|M
    1631|Path With Minimum Effort|M
    787|Cheapest Flights Within K Stops|M
    1334|Find the City With the Smallest Number of Neighbors at a Threshold Distance|M
    1584|Min Cost to Connect All Points|M
    778|Swim in Rising Water|H
    1489|Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree|H`,
  ),
  pattern(
    "trie",
    "Trie",
    "Prefix lookups, autocomplete and word search across many strings.",
    `
    208|Implement Trie (Prefix Tree)|M
    211|Design Add and Search Words Data Structure|M
    648|Replace Words|M
    1268|Search Suggestions System|M
    421|Maximum XOR of Two Numbers in an Array|M
    212|Word Search II|H`,
  ),
  pattern(
    "greedy",
    "Greedy",
    "A locally best choice that you can prove leads to the global optimum.",
    `
    455|Assign Cookies|E
    860|Lemonade Change|E
    53|Maximum Subarray|M
    55|Jump Game|M
    45|Jump Game II|M
    134|Gas Station|M
    846|Hand of Straights|M
    763|Partition Labels|M
    678|Valid Parenthesis String|M
    135|Candy|H`,
  ),
  pattern(
    "dp-1d",
    "1D Dynamic Programming",
    "The answer at i depends on a few earlier answers.",
    `
    70|Climbing Stairs|E
    746|Min Cost Climbing Stairs|E
    198|House Robber|M
    213|House Robber II|M
    91|Decode Ways|M
    322|Coin Change|M
    152|Maximum Product Subarray|M
    139|Word Break|M
    300|Longest Increasing Subsequence|M`,
  ),
  pattern(
    "dp-grid",
    "2D Grid Dynamic Programming",
    "Paths and costs on a grid, built cell by cell.",
    `
    62|Unique Paths|M
    63|Unique Paths II|M
    64|Minimum Path Sum|M
    120|Triangle|M
    931|Minimum Falling Path Sum|M
    221|Maximal Square|M
    174|Dungeon Game|H`,
  ),
  pattern(
    "dp-knapsack",
    "Knapsack DP",
    "Pick items under a capacity: 0/1 knapsack, unbounded knapsack, subset sums.",
    `
    416|Partition Equal Subset Sum|M
    494|Target Sum|M
    1049|Last Stone Weight II|M
    474|Ones and Zeroes|M
    518|Coin Change II|M
    377|Combination Sum IV|M
    279|Perfect Squares|M`,
  ),
  pattern(
    "dp-strings",
    "DP on Strings",
    "Two-string tables: subsequences, edit distance, palindromes and matching.",
    `
    1143|Longest Common Subsequence|M
    583|Delete Operation for Two Strings|M
    5|Longest Palindromic Substring|M
    647|Palindromic Substrings|M
    516|Longest Palindromic Subsequence|M
    72|Edit Distance|M
    97|Interleaving String|M
    115|Distinct Subsequences|H
    44|Wildcard Matching|H
    10|Regular Expression Matching|H`,
  ),
  pattern(
    "dp-stocks",
    "DP on Stocks",
    "State-machine DP: holding or not holding, cooldowns, fees, k transactions.",
    `
    121|Best Time to Buy and Sell Stock|E
    122|Best Time to Buy and Sell Stock II|M
    309|Best Time to Buy and Sell Stock with Cooldown|M
    714|Best Time to Buy and Sell Stock with Transaction Fee|M
    123|Best Time to Buy and Sell Stock III|H
    188|Best Time to Buy and Sell Stock IV|H`,
  ),
  pattern(
    "dp-interval",
    "Interval DP",
    "The best split point inside a range [i, j] (partition DP).",
    `
    375|Guess Number Higher or Lower II|M
    1039|Minimum Score Triangulation of Polygon|M
    1547|Minimum Cost to Cut a Stick|H
    312|Burst Balloons|H`,
  ),
  pattern(
    "bit-manipulation",
    "Bit Manipulation",
    "XOR tricks, bit counting and masks.",
    `
    136|Single Number|E
    191|Number of 1 Bits|E
    338|Counting Bits|E
    190|Reverse Bits|E
    268|Missing Number|E
    371|Sum of Two Integers|M
    137|Single Number II|M
    260|Single Number III|M
    7|Reverse Integer|M`,
  ),
  pattern(
    "math-geometry",
    "Math & Geometry",
    "Matrix traversal and rotation, fast power and digit arithmetic.",
    `
    66|Plus One|E
    48|Rotate Image|M
    54|Spiral Matrix|M
    73|Set Matrix Zeroes|M
    50|Pow(x, n)|M|powx-n
    43|Multiply Strings|M
    2013|Detect Squares|M`,
  ),
  pattern(
    "design",
    "Data Structure Design",
    "Build a structure with the required operations and complexities.",
    `
    705|Design HashSet|E
    706|Design HashMap|E
    232|Implement Queue using Stacks|E
    225|Implement Stack using Queues|E
    380|Insert Delete GetRandom O(1)|M|insert-delete-getrandom-o1
    146|LRU Cache|M
    460|LFU Cache|H`,
  ),
];

export const DSA_PROBLEM_COUNT = new Set(DSA_PATTERNS.flatMap((p) => p.problems.map((q) => q.id))).size;
