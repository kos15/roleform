import type { SheetProblem } from "./types";

export const STRINGS: SheetProblem[] = [
  {
    slug: "length-of-last-word",
    title: "Length of Last Word",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "`s` holds words made of English letters, separated by spaces. There may be extra spaces at the start, at the end or between words. Return the number of letters in the last word.",
    constraints: ["1 ≤ s.length ≤ 10⁴", "s holds only English letters and spaces", "There is at least one word"],
    examples: [
      { input: 's = "good morning"', output: "7", explanation: "The last word is morning." },
      { input: 's = "  see you   "', output: "3", explanation: "The spaces at the end are not part of any word." },
    ],
    signature: { kind: "function", name: "lengthOfLastWord", params: [{ name: "s", type: "string" }], returns: "int" },
    tests: [
      { args: ["good morning"], expected: 7 },
      { args: ["  see you   "], expected: 3 },
      { args: ["tree"], expected: 4 },
      { args: ["a"], expected: 1 },
      { args: ["b   "], expected: 1 },
      { args: ["   lead"], expected: 4 },
      { args: ["one two three x"], expected: 1 },
      { args: ["Big    Gap    Words"], expected: 5 },
    ],
    hints: [
      "Which end of the string is closer to what you are looking for?",
      "Starting at the end, first step over any spaces.",
      "Then count letters until you meet a space or run out of string.",
    ],
    approach:
      "Read from the right. Skip the trailing spaces, then count characters until the next space or the start of the string. Only the last word and the spaces after it are ever looked at.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s", time: "n", space: "1", input: (n) => ["a " + "b".repeat(n - 2)] },
    solutions: {
      javascript: `function lengthOfLastWord(s) {
  let i = s.length - 1;
  while (i >= 0 && s[i] === " ") i--;
  let length = 0;
  while (i >= 0 && s[i] !== " ") {
    length++;
    i--;
  }
  return length;
}`,
      python: `def length_of_last_word(s: str) -> int:
    i = len(s) - 1
    while i >= 0 and s[i] == " ":
        i -= 1
    length = 0
    while i >= 0 and s[i] != " ":
        length += 1
        i -= 1
    return length`,
      java: `class Solution {
    public int lengthOfLastWord(String s) {
        int i = s.length() - 1;
        while (i >= 0 && s.charAt(i) == ' ') i--;
        int length = 0;
        while (i >= 0 && s.charAt(i) != ' ') {
            length++;
            i--;
        }
        return length;
    }
}`,
      cpp: `class Solution {
public:
    int lengthOfLastWord(string& s) {
        int i = (int)s.size() - 1;
        while (i >= 0 && s[i] == ' ') i--;
        int length = 0;
        while (i >= 0 && s[i] != ' ') {
            length++;
            i--;
        }
        return length;
    }
};`,
    },
  },
  {
    slug: "find-words-containing",
    title: "Find Words Containing Character",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "You are given a list of `words` and a single letter `x`. Return the positions (starting at 0) of every word that contains `x` at least once. The positions may come in any order, and the answer is empty when no word has the letter.",
    constraints: ["1 ≤ words.length ≤ 50", "1 ≤ words[i].length ≤ 50", "x and every word use lowercase English letters"],
    examples: [
      { input: 'words = ["sun","moon","star"], x = "s"', output: "[0,2]", explanation: "sun and star have an s, moon does not." },
      { input: 'words = ["abc"], x = "z"', output: "[]", explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "findWordsContaining",
      params: [
        { name: "words", type: "string[]" },
        { name: "x", type: "string" },
      ],
      returns: "int[]",
    },
    match: "any-order",
    tests: [
      { args: [["sun", "moon", "star"], "s"], expected: [0, 2] },
      { args: [["abc"], "z"], expected: [] },
      { args: [["leaf", "tree"], "e"], expected: [0, 1] },
      { args: [["a"], "a"], expected: [0] },
      { args: [["banana", "kiwi", "banana"], "n"], expected: [0, 2] },
      { args: [["xy", "yz", "zx", "yy"], "x"], expected: [0, 2] },
      { args: [["dog", "cat", "cow", "pig"], "g"], expected: [0, 3] },
    ],
    hints: [
      "Each word can be judged on its own.",
      "For one word, you only need to know whether the letter appears, not how often.",
      "Loop over the words by position and keep the positions where the letter is found.",
    ],
    approach:
      "Go through the words with their positions and search each one for the letter. A position is recorded as soon as its word passes, so each character is looked at no more than once.",
    optimalTime: "O(total letters)",
    optimalSpace: "O(n) for the answer",
    growth: { size: "words (each four letters)", time: "n", space: "n", input: (n) => [Array.from({ length: n }, () => "abcx"), "x"] },
    solutions: {
      javascript: `function findWordsContaining(words, x) {
  const found = [];
  for (let i = 0; i < words.length; i++) {
    if (words[i].includes(x)) found.push(i);
  }
  return found;
}`,
      python: `def find_words_containing(words: list[str], x: str) -> list[int]:
    found = []
    for i, word in enumerate(words):
        if x in word:
            found.append(i)
    return found`,
      java: `class Solution {
    public int[] findWordsContaining(String[] words, String x) {
        List<Integer> found = new ArrayList<>();
        for (int i = 0; i < words.length; i++) {
            if (words[i].contains(x)) found.add(i);
        }
        int[] result = new int[found.size()];
        for (int i = 0; i < result.length; i++) result[i] = found.get(i);
        return result;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> findWordsContaining(vector<string>& words, string& x) {
        vector<int> found;
        for (int i = 0; i < (int)words.size(); i++) {
            if (words[i].find(x) != string::npos) found.push_back(i);
        }
        return found;
    }
};`,
    },
  },
  {
    slug: "jewels-and-stones",
    title: "Jewels and Stones",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "Each letter of `jewels` names a kind of stone that is precious. Each letter of `stones` is one stone you own. Return how many of your stones are precious. Upper and lower case count as different kinds.",
    constraints: ["1 ≤ jewels.length, stones.length ≤ 50", "Both hold only English letters", "No letter appears twice in jewels"],
    examples: [
      { input: 'jewels = "bC", stones = "abbCc"', output: "3", explanation: "The two b stones and the one C stone are precious." },
      { input: 'jewels = "z", stones = "ZZ"', output: "0", explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "numJewelsInStones",
      params: [
        { name: "jewels", type: "string" },
        { name: "stones", type: "string" },
      ],
      returns: "int",
    },
    tests: [
      { args: ["bC", "abbCc"], expected: 3 },
      { args: ["z", "ZZ"], expected: 0 },
      { args: ["a", "aaa"], expected: 3 },
      { args: ["xy", "x"], expected: 1 },
      { args: ["AB", "abAB"], expected: 2 },
      { args: ["qrs", "tuvw"], expected: 0 },
      { args: ["mNo", "oNmmNo"], expected: 6 },
    ],
    hints: [
      "For each stone you have one yes or no question.",
      "Searching all of jewels for every stone repeats work. What structure answers membership at once?",
      "Put the jewel letters in a set, then count the stones found in it.",
    ],
    approach:
      "Build a set of the jewel letters, then walk through the stones and count those in the set. Each lookup takes constant time, so the two strings are each read once.",
    optimalTime: "O(j + s)",
    optimalSpace: "O(j)",
    growth: { size: "stones (three kinds of jewel)", time: "n", space: "1", input: (n) => ["abc", Array.from({ length: n }, (_, i) => "abcd"[i % 4]).join("")] },
    solutions: {
      javascript: `function numJewelsInStones(jewels, stones) {
  const precious = new Set(jewels);
  let count = 0;
  for (const stone of stones) {
    if (precious.has(stone)) count++;
  }
  return count;
}`,
      python: `def num_jewels_in_stones(jewels: str, stones: str) -> int:
    precious = set(jewels)
    count = 0
    for stone in stones:
        if stone in precious:
            count += 1
    return count`,
      java: `class Solution {
    public int numJewelsInStones(String jewels, String stones) {
        Set<Character> precious = new HashSet<>();
        for (int i = 0; i < jewels.length(); i++) precious.add(jewels.charAt(i));
        int count = 0;
        for (int i = 0; i < stones.length(); i++) {
            if (precious.contains(stones.charAt(i))) count++;
        }
        return count;
    }
}`,
      cpp: `class Solution {
public:
    int numJewelsInStones(string& jewels, string& stones) {
        unordered_set<char> precious(jewels.begin(), jewels.end());
        int count = 0;
        for (char stone : stones) {
            if (precious.count(stone)) count++;
        }
        return count;
    }
};`,
    },
  },
  {
    slug: "most-frequent-vowel-consonant",
    title: "Find Most Frequent Vowel and Consonant",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "`s` is made of lowercase letters, and the vowels are `a`, `e`, `i`, `o` and `u`. Take how often the most common vowel appears, and how often the most common consonant appears, and return the sum of the two. A group with no letters in `s` counts as 0.",
    constraints: ["1 ≤ s.length ≤ 100", "s holds only lowercase English letters"],
    examples: [
      { input: 's = "banana"', output: "5", explanation: "a appears 3 times and n appears 2 times." },
      { input: 's = "eee"', output: "3", explanation: "There is no consonant, so that side adds 0." },
    ],
    signature: { kind: "function", name: "maxFreqSum", params: [{ name: "s", type: "string" }], returns: "int" },
    tests: [
      { args: ["banana"], expected: 5 },
      { args: ["eee"], expected: 3 },
      { args: ["tree"], expected: 3 },
      { args: ["b"], expected: 1 },
      { args: ["rhythm"], expected: 2 },
      { args: ["aeiou"], expected: 1 },
      { args: ["mississippi"], expected: 8 },
      { args: ["zzzzaaaaaoo"], expected: 9 },
    ],
    hints: [
      "First find out how often each letter appears.",
      "Keep two running maximums, one for vowels and one for consonants.",
      "Count all 26 letters, then go through the counts and put each into the right maximum.",
    ],
    approach:
      "Count every letter, then look through the counts once, keeping the largest among vowels and the largest among consonants. There are only 26 counts, however long the string is.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => "abcde"[i % 5]).join("")] },
    solutions: {
      javascript: `function maxFreqSum(s) {
  const counts = new Map();
  for (const c of s) counts.set(c, (counts.get(c) || 0) + 1);
  let vowel = 0;
  let consonant = 0;
  for (const [c, count] of counts) {
    if ("aeiou".includes(c)) vowel = Math.max(vowel, count);
    else consonant = Math.max(consonant, count);
  }
  return vowel + consonant;
}`,
      python: `def max_freq_sum(s: str) -> int:
    counts = {}
    for c in s:
        counts[c] = counts.get(c, 0) + 1
    vowel = consonant = 0
    for c, count in counts.items():
        if c in "aeiou":
            vowel = max(vowel, count)
        else:
            consonant = max(consonant, count)
    return vowel + consonant`,
      java: `class Solution {
    public int maxFreqSum(String s) {
        int[] counts = new int[26];
        for (int i = 0; i < s.length(); i++) counts[s.charAt(i) - 'a']++;
        int vowel = 0, consonant = 0;
        for (int i = 0; i < 26; i++) {
            if ("aeiou".indexOf('a' + i) >= 0) vowel = Math.max(vowel, counts[i]);
            else consonant = Math.max(consonant, counts[i]);
        }
        return vowel + consonant;
    }
}`,
      cpp: `class Solution {
public:
    int maxFreqSum(string& s) {
        int counts[26] = {0};
        for (char c : s) counts[c - 'a']++;
        int vowel = 0, consonant = 0;
        for (int i = 0; i < 26; i++) {
            if (string("aeiou").find((char)('a' + i)) != string::npos) vowel = max(vowel, counts[i]);
            else consonant = max(consonant, counts[i]);
        }
        return vowel + consonant;
    }
};`,
    },
  },
  {
    slug: "split-balanced-strings",
    title: "Split a String in Balanced Strings",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "A string of `L` and `R` is balanced when it has as many of one as of the other. `s` is balanced. Cut it into pieces, each of them balanced, using every character once. Return the largest number of pieces you can get.",
    constraints: ["2 ≤ s.length ≤ 1000", "s holds only L and R", "s is balanced"],
    examples: [
      { input: 's = "RLRRLL"', output: "2", explanation: "Cut into RL and RRLL." },
      { input: 's = "LLLRRR"', output: "1", explanation: "No shorter balanced start exists." },
    ],
    signature: { kind: "function", name: "balancedStringSplit", params: [{ name: "s", type: "string" }], returns: "int" },
    tests: [
      { args: ["RLRRLL"], expected: 2 },
      { args: ["LLLRRR"], expected: 1 },
      { args: ["RL"], expected: 1 },
      { args: ["LRLRLR"], expected: 3 },
      { args: ["RRLLLLRR"], expected: 2 },
      { args: ["LLRRLRRRLL"], expected: 3 },
      { args: ["RLLLLRRRLR"], expected: 3 },
    ],
    hints: [
      "Is there ever a reason to wait before cutting once a piece is balanced?",
      "Track the difference between the number of R and the number of L seen so far.",
      "Every time the difference returns to zero, one more piece has ended.",
    ],
    approach:
      "Keep a running balance, adding one for R and taking one for L, and count the times it reaches zero. Cutting at the first chance is best, because what remains is still balanced and can be cut further.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s", time: "n", space: "1", input: (n) => ["RL".repeat(n >> 1)] },
    solutions: {
      javascript: `function balancedStringSplit(s) {
  let balance = 0;
  let pieces = 0;
  for (const c of s) {
    balance += c === "R" ? 1 : -1;
    if (balance === 0) pieces++;
  }
  return pieces;
}`,
      python: `def balanced_string_split(s: str) -> int:
    balance = 0
    pieces = 0
    for c in s:
        balance += 1 if c == "R" else -1
        if balance == 0:
            pieces += 1
    return pieces`,
      java: `class Solution {
    public int balancedStringSplit(String s) {
        int balance = 0, pieces = 0;
        for (int i = 0; i < s.length(); i++) {
            balance += s.charAt(i) == 'R' ? 1 : -1;
            if (balance == 0) pieces++;
        }
        return pieces;
    }
}`,
      cpp: `class Solution {
public:
    int balancedStringSplit(string& s) {
        int balance = 0, pieces = 0;
        for (char c : s) {
            balance += c == 'R' ? 1 : -1;
            if (balance == 0) pieces++;
        }
        return pieces;
    }
};`,
    },
  },
  {
    slug: "reverse-string-ii",
    title: "Reverse String II",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "Cut `s` into blocks of `2k` characters. In each block, reverse the first `k` characters and leave the rest as they are. If the last block has fewer than `k` characters, reverse all of them. Return the new string.",
    constraints: ["1 ≤ s.length ≤ 10⁴", "s holds only lowercase English letters", "1 ≤ k ≤ 10⁴"],
    examples: [
      { input: 's = "abcdefg", k = 2', output: '"bacdfeg"', explanation: "ab and ef are reversed; cd and g stay as they are." },
      { input: 's = "abc", k = 5', output: '"cba"', explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "reverseStr",
      params: [
        { name: "s", type: "string" },
        { name: "k", type: "int" },
      ],
      returns: "string",
    },
    tests: [
      { args: ["abcdefg", 2], expected: "bacdfeg" },
      { args: ["abc", 5], expected: "cba" },
      { args: ["abcd", 2], expected: "bacd" },
      { args: ["a", 1], expected: "a" },
      { args: ["abcdef", 1], expected: "abcdef" },
      { args: ["abcdefgh", 3], expected: "cbadefhg" },
      { args: ["abcdefghij", 4], expected: "dcbaefghji" },
      { args: ["hello", 5], expected: "olleh" },
    ],
    hints: [
      "Where does each block that needs work begin?",
      "Block starts are 0, 2k, 4k and so on. Jump straight between them.",
      "Turn the string into an array and swap from both ends of each stretch, stopping the stretch at the end of the string.",
    ],
    approach:
      "Visit the start of every block, then reverse the first `k` characters there with two indexes moving inwards. Capping the right index at the last character handles a short final block.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "characters in s", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => "abcdefgh"[i % 8]).join(""), 3] },
    solutions: {
      javascript: `function reverseStr(s, k) {
  const chars = s.split("");
  for (let start = 0; start < chars.length; start += 2 * k) {
    let left = start;
    let right = Math.min(start + k, chars.length) - 1;
    while (left < right) {
      const held = chars[left];
      chars[left] = chars[right];
      chars[right] = held;
      left++;
      right--;
    }
  }
  return chars.join("");
}`,
      python: `def reverse_str(s: str, k: int) -> str:
    chars = list(s)
    for start in range(0, len(chars), 2 * k):
        left, right = start, min(start + k, len(chars)) - 1
        while left < right:
            chars[left], chars[right] = chars[right], chars[left]
            left += 1
            right -= 1
    return "".join(chars)`,
      java: `class Solution {
    public String reverseStr(String s, int k) {
        char[] chars = s.toCharArray();
        for (int start = 0; start < chars.length; start += 2 * k) {
            int left = start, right = Math.min(start + k, chars.length) - 1;
            while (left < right) {
                char held = chars[left];
                chars[left] = chars[right];
                chars[right] = held;
                left++;
                right--;
            }
        }
        return new String(chars);
    }
}`,
      cpp: `class Solution {
public:
    string reverseStr(string& s, int k) {
        string chars = s;
        int n = (int)chars.size();
        for (int start = 0; start < n; start += 2 * k) {
            reverse(chars.begin() + start, chars.begin() + min(start + k, n));
        }
        return chars;
    }
};`,
    },
  },
  {
    slug: "valid-palindrome",
    title: "Valid Palindrome",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "Look only at the letters and digits of `s`, and treat upper and lower case as the same. Return `true` if what is left reads the same forwards and backwards, and `false` otherwise. A string with no letters or digits counts as a palindrome.",
    constraints: ["1 ≤ s.length ≤ 2 × 10⁵", "s holds only printable ASCII characters"],
    examples: [
      { input: 's = "Never odd, or even!"', output: "true", explanation: "Without spaces and punctuation it reads neveroddoreven." },
      { input: 's = "hello"', output: "false", explanation: "" },
    ],
    signature: { kind: "function", name: "isPalindrome", params: [{ name: "s", type: "string" }], returns: "bool" },
    tests: [
      { args: ["Never odd, or even!"], expected: true },
      { args: ["hello"], expected: false },
      { args: ["abba"], expected: true },
      { args: [" "], expected: true },
      { args: [".,;:"], expected: true },
      { args: ["0P"], expected: false },
      { args: ["1a2,2A1"], expected: true },
      { args: ["ab_a"], expected: true },
      { args: ["12 31"], expected: false },
    ],
    hints: [
      "You could build a cleaned copy and compare it with its reverse. Can you avoid the copy?",
      "Keep one position at each end and move them towards each other.",
      "Each position skips anything that is not a letter or digit, then the two characters are compared in lower case.",
    ],
    approach:
      "Two indexes start at the ends and move inwards, skipping characters that do not count. Any pair that differs after lowering the case settles the answer as false; if the indexes meet, it is a palindrome.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => (i % 4 === 1 || (n - 1 - i) % 4 === 1 ? "," : "a")).join("")] },
    solutions: {
      javascript: `function isPalindrome(s) {
  const counts = (c) => (c >= "a" && c <= "z") || (c >= "0" && c <= "9");
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    const a = s[left].toLowerCase();
    const b = s[right].toLowerCase();
    if (!counts(a)) left++;
    else if (!counts(b)) right--;
    else {
      if (a !== b) return false;
      left++;
      right--;
    }
  }
  return true;
}`,
      python: `def is_palindrome(s: str) -> bool:
    left, right = 0, len(s) - 1
    while left < right:
        if not s[left].isalnum():
            left += 1
        elif not s[right].isalnum():
            right -= 1
        else:
            if s[left].lower() != s[right].lower():
                return False
            left += 1
            right -= 1
    return True`,
      java: `class Solution {
    public boolean isPalindrome(String s) {
        int left = 0, right = s.length() - 1;
        while (left < right) {
            char a = s.charAt(left), b = s.charAt(right);
            if (!Character.isLetterOrDigit(a)) left++;
            else if (!Character.isLetterOrDigit(b)) right--;
            else {
                if (Character.toLowerCase(a) != Character.toLowerCase(b)) return false;
                left++;
                right--;
            }
        }
        return true;
    }
}`,
      cpp: `class Solution {
public:
    bool isPalindrome(string& s) {
        int left = 0, right = (int)s.size() - 1;
        while (left < right) {
            if (!isalnum(s[left])) left++;
            else if (!isalnum(s[right])) right--;
            else {
                if (tolower(s[left]) != tolower(s[right])) return false;
                left++;
                right--;
            }
        }
        return true;
    }
};`,
    },
  },
  {
    slug: "largest-odd-number",
    title: "Largest Odd Number in String",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "`num` is a whole number written as a string of digits, and it may be far too long for a number type. Among all its substrings (runs of neighbouring digits), find the one with the largest value that is odd, and return it as a string. Return `\"\"` if no substring is odd.",
    constraints: ["1 ≤ num.length ≤ 10⁵", "num holds only digits", "num does not start with 0"],
    examples: [
      { input: 'num = "52"', output: '"5"', explanation: "52 and 2 are even, so 5 is the largest odd choice." },
      { input: 'num = "4206"', output: '""', explanation: "Every digit is even." },
    ],
    signature: { kind: "function", name: "largestOddNumber", params: [{ name: "num", type: "string" }], returns: "string" },
    tests: [
      { args: ["52"], expected: "5" },
      { args: ["4206"], expected: "" },
      { args: ["35427"], expected: "35427" },
      { args: ["7"], expected: "7" },
      { args: ["8"], expected: "" },
      { args: ["1000"], expected: "1" },
      { args: ["246813"], expected: "246813" },
      { args: ["9999999999999999999999998"], expected: "999999999999999999999999" },
    ],
    hints: [
      "What makes a number odd? Only one of its digits decides.",
      "A longer number beats a shorter one, so start the substring as far left as you can.",
      "Find the last odd digit and keep everything from the beginning up to it.",
    ],
    approach:
      "A number is odd exactly when its last digit is odd. The longest such substring starts at the first digit and ends at the rightmost odd digit, and being longest it is also the largest, so one scan from the right finds it.",
    optimalTime: "O(n)",
    optimalSpace: "O(n) for the answer, O(1) besides it",
    growth: { size: "digits (the only odd one is halfway)", time: "n", space: "n", input: (n) => ["2".repeat(n >> 1) + "1" + "2".repeat(n - (n >> 1) - 1)] },
    solutions: {
      javascript: `function largestOddNumber(num) {
  for (let i = num.length - 1; i >= 0; i--) {
    if (Number(num[i]) % 2 === 1) return num.slice(0, i + 1);
  }
  return "";
}`,
      python: `def largest_odd_number(num: str) -> str:
    for i in range(len(num) - 1, -1, -1):
        if int(num[i]) % 2 == 1:
            return num[:i + 1]
    return ""`,
      java: `class Solution {
    public String largestOddNumber(String num) {
        for (int i = num.length() - 1; i >= 0; i--) {
            if ((num.charAt(i) - '0') % 2 == 1) return num.substring(0, i + 1);
        }
        return "";
    }
}`,
      cpp: `class Solution {
public:
    string largestOddNumber(string& num) {
        for (int i = (int)num.size() - 1; i >= 0; i--) {
            if ((num[i] - '0') % 2 == 1) return num.substr(0, i + 1);
        }
        return "";
    }
};`,
    },
  },
  {
    slug: "longest-common-prefix",
    title: "Longest Common Prefix",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "You are given a list of words `strs`. Find the longest piece of text that every one of them starts with, and return it. Return `\"\"` when they share no first letter. With a single word, the answer is that word.",
    constraints: ["1 ≤ strs.length ≤ 200", "0 ≤ strs[i].length ≤ 200", "strs[i] holds only lowercase English letters"],
    examples: [
      { input: 'strs = ["flower","flow","flight"]', output: '"fl"', explanation: "All three begin with fl, but their third letters differ." },
      { input: 'strs = ["dog","racecar","car"]', output: '""', explanation: "" },
    ],
    signature: { kind: "function", name: "longestCommonPrefix", params: [{ name: "strs", type: "string[]" }], returns: "string" },
    tests: [
      { args: [["flower", "flow", "flight"]], expected: "fl" },
      { args: [["dog", "racecar", "car"]], expected: "" },
      { args: [["alone"]], expected: "alone" },
      { args: [["abc", "ab", "a"]], expected: "a" },
      { args: [["", "b"]], expected: "" },
      { args: [["same", "same", "same"]], expected: "same" },
      { args: [["interview", "internal", "interval"]], expected: "inter" },
      { args: [["ab", "abcd", "abce"]], expected: "ab" },
    ],
    hints: [
      "The answer can be no longer than the first word.",
      "Check one letter position at a time across all the words.",
      "Stop at the first position where some word has ended or holds a different letter.",
    ],
    approach:
      "Compare the words column by column, using the first word as the guide. The first column where a word runs out or disagrees marks the end of the shared prefix.",
    optimalTime: "O(total letters)",
    optimalSpace: "O(1) besides the answer",
    growth: { size: "words in strs (each six letters)", time: "n", space: "1", input: (n) => [Array.from({ length: n }, () => "prefix")] },
    solutions: {
      javascript: `function longestCommonPrefix(strs) {
  const first = strs[0];
  for (let i = 0; i < first.length; i++) {
    for (const word of strs) {
      if (i === word.length || word[i] !== first[i]) return first.slice(0, i);
    }
  }
  return first;
}`,
      python: `def longest_common_prefix(strs: list[str]) -> str:
    first = strs[0]
    for i in range(len(first)):
        for word in strs:
            if i == len(word) or word[i] != first[i]:
                return first[:i]
    return first`,
      java: `class Solution {
    public String longestCommonPrefix(String[] strs) {
        String first = strs[0];
        for (int i = 0; i < first.length(); i++) {
            for (String word : strs) {
                if (i == word.length() || word.charAt(i) != first.charAt(i)) return first.substring(0, i);
            }
        }
        return first;
    }
}`,
      cpp: `class Solution {
public:
    string longestCommonPrefix(vector<string>& strs) {
        string first = strs[0];
        for (int i = 0; i < (int)first.size(); i++) {
            for (const string& word : strs) {
                if (i == (int)word.size() || word[i] != first[i]) return first.substr(0, i);
            }
        }
        return first;
    }
};`,
    },
  },
  {
    slug: "valid-anagram",
    title: "Valid Anagram",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "Two words are anagrams when one can be made by rearranging the letters of the other, using every letter exactly as often as it appears. Given `s` and `t`, return `true` if they are anagrams and `false` if not.",
    constraints: ["1 ≤ s.length, t.length ≤ 5 × 10⁴", "s and t hold only lowercase English letters"],
    examples: [
      { input: 's = "listen", t = "silent"', output: "true", explanation: "The same six letters in another order." },
      { input: 's = "rat", t = "car"', output: "false", explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "isAnagram",
      params: [
        { name: "s", type: "string" },
        { name: "t", type: "string" },
      ],
      returns: "bool",
    },
    tests: [
      { args: ["listen", "silent"], expected: true },
      { args: ["rat", "car"], expected: false },
      { args: ["a", "a"], expected: true },
      { args: ["ab", "a"], expected: false },
      { args: ["a", "ab"], expected: false },
      { args: ["aacc", "ccac"], expected: false },
      { args: ["aab", "abb"], expected: false },
      { args: ["anagram", "nagaram"], expected: true },
      { args: ["ad", "bc"], expected: false },
    ],
    hints: [
      "If the lengths differ, you already know the answer.",
      "Sorting both works. Can you avoid sorting by counting instead?",
      "Add one for each letter of s, take one away for each letter of t, and see that nothing drops below zero.",
    ],
    approach:
      "Count the letters of `s`, then spend those counts on the letters of `t`. With equal lengths, the words are anagrams exactly when `t` never asks for a letter that has run out.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: {
      size: "characters in each word",
      time: "n",
      space: "1",
      input: (n) => {
        const s = Array.from({ length: n }, (_, i) => "abcd"[i % 4]).join("");
        return [s, [...s].reverse().join("")];
      },
    },
    solutions: {
      javascript: `function isAnagram(s, t) {
  if (s.length !== t.length) return false;
  const counts = new Map();
  for (const c of s) counts.set(c, (counts.get(c) || 0) + 1);
  for (const c of t) {
    if (!counts.get(c)) return false;
    counts.set(c, counts.get(c) - 1);
  }
  return true;
}`,
      python: `def is_anagram(s: str, t: str) -> bool:
    if len(s) != len(t):
        return False
    counts = {}
    for c in s:
        counts[c] = counts.get(c, 0) + 1
    for c in t:
        if not counts.get(c):
            return False
        counts[c] -= 1
    return True`,
      java: `class Solution {
    public boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) return false;
        int[] counts = new int[26];
        for (int i = 0; i < s.length(); i++) counts[s.charAt(i) - 'a']++;
        for (int i = 0; i < t.length(); i++) {
            if (--counts[t.charAt(i) - 'a'] < 0) return false;
        }
        return true;
    }
}`,
      cpp: `class Solution {
public:
    bool isAnagram(string& s, string& t) {
        if (s.size() != t.size()) return false;
        int counts[26] = {0};
        for (char c : s) counts[c - 'a']++;
        for (char c : t) {
            if (--counts[c - 'a'] < 0) return false;
        }
        return true;
    }
};`,
    },
  },
  {
    slug: "isomorphic-strings",
    title: "Isomorphic Strings",
    difficulty: "easy",
    topic: "Strings",
    statement:
      "`s` and `t` have the same length. Return `true` if you can turn `s` into `t` by replacing characters, where every copy of a character gets the same replacement and two different characters never get the same one. A character may stay as it is. Otherwise return `false`.",
    constraints: ["1 ≤ s.length ≤ 5 × 10⁴", "t.length = s.length", "s and t hold only printable ASCII characters"],
    examples: [
      { input: 's = "egg", t = "add"', output: "true", explanation: "e becomes a and g becomes d." },
      { input: 's = "ab", t = "cc"', output: "false", explanation: "a and b cannot both become c." },
    ],
    signature: {
      kind: "function",
      name: "isIsomorphic",
      params: [
        { name: "s", type: "string" },
        { name: "t", type: "string" },
      ],
      returns: "bool",
    },
    tests: [
      { args: ["egg", "add"], expected: true },
      { args: ["ab", "cc"], expected: false },
      { args: ["foo", "bar"], expected: false },
      { args: ["a", "a"], expected: true },
      { args: ["paper", "title"], expected: true },
      { args: ["badc", "baba"], expected: false },
      { args: ["aa", "ab"], expected: false },
      { args: ["13 1", "42 4"], expected: true },
      { args: ["ab", "ba"], expected: true },
    ],
    hints: [
      "Remember what each character of s was turned into, and check it the next time.",
      "That alone lets two characters share a replacement. What second record stops it?",
      "Keep a map in each direction, and fail as soon as either one disagrees with the current pair.",
    ],
    approach:
      "Walk both strings together, keeping a map from `s` to `t` and another from `t` back to `s`. A pair that contradicts either map means no one-to-one replacement exists.",
    optimalTime: "O(n)",
    optimalSpace: "O(1), since the alphabet is fixed",
    growth: {
      size: "characters in each string (four kinds)",
      time: "n",
      space: "1",
      input: (n) => [Array.from({ length: n }, (_, i) => "abcd"[i % 4]).join(""), Array.from({ length: n }, (_, i) => "wxyz"[i % 4]).join("")],
    },
    solutions: {
      javascript: `function isIsomorphic(s, t) {
  const forward = new Map();
  const back = new Map();
  for (let i = 0; i < s.length; i++) {
    const a = s[i];
    const b = t[i];
    if (forward.has(a) && forward.get(a) !== b) return false;
    if (back.has(b) && back.get(b) !== a) return false;
    forward.set(a, b);
    back.set(b, a);
  }
  return true;
}`,
      python: `def is_isomorphic(s: str, t: str) -> bool:
    forward, back = {}, {}
    for a, b in zip(s, t):
        if forward.setdefault(a, b) != b or back.setdefault(b, a) != a:
            return False
    return True`,
      java: `class Solution {
    public boolean isIsomorphic(String s, String t) {
        Map<Character, Character> forward = new HashMap<>();
        Map<Character, Character> back = new HashMap<>();
        for (int i = 0; i < s.length(); i++) {
            char a = s.charAt(i), b = t.charAt(i);
            if (forward.getOrDefault(a, b) != b || back.getOrDefault(b, a) != a) return false;
            forward.put(a, b);
            back.put(b, a);
        }
        return true;
    }
}`,
      cpp: `class Solution {
public:
    bool isIsomorphic(string& s, string& t) {
        unordered_map<char, char> forward, back;
        for (int i = 0; i < (int)s.size(); i++) {
            char a = s[i], b = t[i];
            if (forward.count(a) && forward[a] != b) return false;
            if (back.count(b) && back[b] != a) return false;
            forward[a] = b;
            back[b] = a;
        }
        return true;
    }
};`,
    },
  },
  {
    slug: "group-anagrams",
    title: "Group Anagrams",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "Some words in `strs` are anagrams of each other: they use the same letters the same number of times. Put the words into groups so that two words share a group exactly when they are anagrams, and return the groups. Repeated words are all kept. The groups, and the words inside them, may be in any order.",
    constraints: ["1 ≤ strs.length ≤ 10⁴", "0 ≤ strs[i].length ≤ 100", "strs[i] holds only lowercase English letters"],
    examples: [
      { input: 'strs = ["eat","tea","tan","ate","nat","bat"]', output: '[["eat","tea","ate"],["tan","nat"],["bat"]]', explanation: "Each group is built from one set of letters." },
      { input: 'strs = [""]', output: '[[""]]', explanation: "" },
    ],
    signature: { kind: "function", name: "groupAnagrams", params: [{ name: "strs", type: "string[]" }], returns: "string[][]" },
    match: "any-order-inside",
    tests: [
      { args: [["eat", "tea", "tan", "ate", "nat", "bat"]], expected: [["eat", "tea", "ate"], ["tan", "nat"], ["bat"]] },
      { args: [[""]], expected: [[""]] },
      { args: [["a"]], expected: [["a"]] },
      { args: [["x", "y", "x"]], expected: [["x", "x"], ["y"]] },
      { args: [["aab", "abb", "baa"]], expected: [["aab", "baa"], ["abb"]] },
      { args: [["ad", "bc"]], expected: [["ad"], ["bc"]] },
      { args: [["abc", "bca", "cab", "xyz"]], expected: [["abc", "bca", "cab"], ["xyz"]] },
      { args: [["", "b", ""]], expected: [["", ""], ["b"]] },
    ],
    hints: [
      "What do two anagrams have in common that you could compute from one word alone?",
      "Sorting the letters of a word gives the same result for every anagram of it.",
      "Use that sorted form as a key in a map, and add each word to the list under its key.",
    ],
    approach:
      "Give every word a signature, its letters in sorted order, and collect words by signature in a map. Anagrams share a signature and nothing else does, so the lists in the map are the groups.",
    optimalTime: "O(n · k log k) for n words of up to k letters",
    optimalSpace: "O(n · k)",
    growth: { size: "words (each five letters)", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => ["abcde", "edcba", "fghij", "klmno"][i % 4])] },
    solutions: {
      javascript: `function groupAnagrams(strs) {
  const groups = new Map();
  for (const word of strs) {
    const key = word.split("").sort().join("");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word);
  }
  return [...groups.values()];
}`,
      python: `def group_anagrams(strs: list[str]) -> list[list[str]]:
    groups = {}
    for word in strs:
        key = "".join(sorted(word))
        groups.setdefault(key, []).append(word)
    return list(groups.values())`,
      java: `class Solution {
    public List<List<String>> groupAnagrams(String[] strs) {
        Map<String, List<String>> groups = new HashMap<>();
        for (String word : strs) {
            char[] letters = word.toCharArray();
            Arrays.sort(letters);
            groups.computeIfAbsent(new String(letters), key -> new ArrayList<>()).add(word);
        }
        return new ArrayList<>(groups.values());
    }
}`,
      cpp: `class Solution {
public:
    vector<vector<string>> groupAnagrams(vector<string>& strs) {
        unordered_map<string, vector<string>> groups;
        for (const string& word : strs) {
            string key = word;
            sort(key.begin(), key.end());
            groups[key].push_back(word);
        }
        vector<vector<string>> result;
        for (auto& entry : groups) result.push_back(entry.second);
        return result;
    }
};`,
    },
  },
  {
    slug: "min-add-parentheses",
    title: "Minimum Add to Make Parentheses Valid",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "`s` is made of `(` and `)`. It is valid when every `(` is closed by a later `)` and every `)` closes an earlier `(`. You may insert either bracket anywhere. Return the fewest insertions that make `s` valid.",
    constraints: ["1 ≤ s.length ≤ 1000", "s holds only ( and )"],
    examples: [
      { input: 's = "())"', output: "1", explanation: "One ( at the front is enough." },
      { input: 's = "((("', output: "3", explanation: "Each open bracket needs its own closing one." },
    ],
    signature: { kind: "function", name: "minAddToMakeValid", params: [{ name: "s", type: "string" }], returns: "int" },
    tests: [
      { args: ["())"], expected: 1 },
      { args: ["((("], expected: 3 },
      { args: ["()"], expected: 0 },
      { args: [")"], expected: 1 },
      { args: [")("], expected: 2 },
      { args: ["()))(("], expected: 4 },
      { args: ["(()())"], expected: 0 },
      { args: ["))(())(("], expected: 4 },
    ],
    hints: [
      "Counting how many of each bracket there are is not enough. Why does `)(` need two?",
      "Read left to right and track how many open brackets are still waiting.",
      "A `)` with nothing waiting costs one insertion. Whatever is still waiting at the end costs one each.",
    ],
    approach:
      "Keep a count of unmatched open brackets. A closing bracket uses one up, or, if there is none, adds one to the insertions. At the end every bracket still open needs one more insertion.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s", time: "n", space: "1", input: (n) => ["))((".repeat(n >> 2)] },
    solutions: {
      javascript: `function minAddToMakeValid(s) {
  let open = 0;
  let added = 0;
  for (const c of s) {
    if (c === "(") open++;
    else if (open > 0) open--;
    else added++;
  }
  return added + open;
}`,
      python: `def min_add_to_make_valid(s: str) -> int:
    waiting = 0
    added = 0
    for c in s:
        if c == "(":
            waiting += 1
        elif waiting > 0:
            waiting -= 1
        else:
            added += 1
    return added + waiting`,
      java: `class Solution {
    public int minAddToMakeValid(String s) {
        int open = 0, added = 0;
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) == '(') open++;
            else if (open > 0) open--;
            else added++;
        }
        return added + open;
    }
}`,
      cpp: `class Solution {
public:
    int minAddToMakeValid(string& s) {
        int open = 0, added = 0;
        for (char c : s) {
            if (c == '(') open++;
            else if (open > 0) open--;
            else added++;
        }
        return added + open;
    }
};`,
    },
  },
  {
    slug: "reverse-words",
    title: "Reverse Words in a String",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "A word in `s` is a run of characters other than spaces. Return a string with the same words in the opposite order, separated by exactly one space, with no spaces at the start or the end. The letters inside each word keep their order.",
    constraints: ["1 ≤ s.length ≤ 10⁴", "s holds English letters, digits and spaces", "There is at least one word"],
    examples: [
      { input: 's = "the sky is blue"', output: '"blue is sky the"', explanation: "" },
      { input: 's = "  hello   world  "', output: '"world hello"', explanation: "Extra spaces are dropped." },
    ],
    signature: { kind: "function", name: "reverseWords", params: [{ name: "s", type: "string" }], returns: "string" },
    tests: [
      { args: ["the sky is blue"], expected: "blue is sky the" },
      { args: ["  hello   world  "], expected: "world hello" },
      { args: ["one"], expected: "one" },
      { args: ["  x  "], expected: "x" },
      { args: ["a good   example"], expected: "example good a" },
      { args: ["4 3 2 1"], expected: "1 2 3 4" },
      { args: ["Hi Hi there"], expected: "there Hi Hi" },
    ],
    hints: [
      "First get the words themselves, with all the spaces gone.",
      "If you read the string from the right, you meet the words in the order you want them.",
      "Skip spaces, mark where a word ends, walk back to where it begins, and append that slice.",
    ],
    approach:
      "Scan from the right, cutting out one word at a time and adding it to a list. Joining the list with single spaces gives the reversed order and removes all the extra spacing.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "characters in s", time: "n", space: "n", input: (n) => ["ab ".repeat(Math.ceil(n / 3)).slice(0, n)] },
    solutions: {
      javascript: `function reverseWords(s) {
  const words = [];
  let i = s.length - 1;
  while (i >= 0) {
    if (s[i] === " ") {
      i--;
      continue;
    }
    const end = i + 1;
    while (i >= 0 && s[i] !== " ") i--;
    words.push(s.slice(i + 1, end));
  }
  return words.join(" ");
}`,
      python: `def reverse_words(s: str) -> str:
    words = []
    i = len(s) - 1
    while i >= 0:
        if s[i] == " ":
            i -= 1
            continue
        end = i + 1
        while i >= 0 and s[i] != " ":
            i -= 1
        words.append(s[i + 1:end])
    return " ".join(words)`,
      java: `class Solution {
    public String reverseWords(String s) {
        StringBuilder words = new StringBuilder();
        int i = s.length() - 1;
        while (i >= 0) {
            if (s.charAt(i) == ' ') {
                i--;
                continue;
            }
            int end = i + 1;
            while (i >= 0 && s.charAt(i) != ' ') i--;
            if (words.length() > 0) words.append(' ');
            words.append(s, i + 1, end);
        }
        return words.toString();
    }
}`,
      cpp: `class Solution {
public:
    string reverseWords(string& s) {
        string words;
        int i = (int)s.size() - 1;
        while (i >= 0) {
            if (s[i] == ' ') {
                i--;
                continue;
            }
            int end = i + 1;
            while (i >= 0 && s[i] != ' ') i--;
            if (!words.empty()) words += ' ';
            words += s.substr(i + 1, end - i - 1);
        }
        return words;
    }
};`,
    },
  },
  {
    slug: "sum-of-beauty",
    title: "Sum of Beauty of All Substrings",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "The beauty of a string is how often its most frequent letter appears minus how often its least frequent letter appears, counting only letters that are in it. Return the sum of the beauty of every substring of `s`. Substrings at different positions are counted separately, even when they read the same.",
    constraints: ["1 ≤ s.length ≤ 500", "s holds only lowercase English letters"],
    examples: [
      { input: 's = "aab"', output: "1", explanation: "Only aab has beauty above 0: a appears twice and b once." },
      { input: 's = "aabcb"', output: "5", explanation: "" },
    ],
    signature: { kind: "function", name: "beautySum", params: [{ name: "s", type: "string" }], returns: "int" },
    tests: [
      { args: ["aab"], expected: 1 },
      { args: ["aabcb"], expected: 5 },
      { args: ["aabcbaa"], expected: 17 },
      { args: ["a"], expected: 0 },
      { args: ["ab"], expected: 0 },
      { args: ["aaaa"], expected: 0 },
      { args: ["abcabc"], expected: 5 },
      { args: ["aaabbc"], expected: 10 },
      { args: ["zzzyx"], expected: 6 },
    ],
    hints: [
      "Counting the letters of each substring from scratch is too much repeated work.",
      "Fix where the substring starts and grow it one letter at a time, updating the counts as you go.",
      "After each new letter, scan the 26 counts for the largest and the smallest one above zero.",
    ],
    approach:
      "For every start, extend the end one character at a time and keep 26 letter counts. Each extension changes one count, and finding the largest and smallest non-zero counts takes only 26 steps, so no substring is recounted.",
    optimalTime: "O(26 · n²)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s", time: "n^2", space: "1", sizes: [8, 16, 32, 48, 64, 80], input: (n) => [Array.from({ length: n }, (_, i) => "aabc"[i % 4]).join("")] },
    solutions: {
      javascript: `function beautySum(s) {
  let total = 0;
  for (let start = 0; start < s.length; start++) {
    const counts = new Array(26).fill(0);
    for (let end = start; end < s.length; end++) {
      counts[s.charCodeAt(end) - 97]++;
      let most = 0;
      let least = s.length;
      for (const count of counts) {
        if (count === 0) continue;
        most = Math.max(most, count);
        least = Math.min(least, count);
      }
      total += most - least;
    }
  }
  return total;
}`,
      python: `def beauty_sum(s: str) -> int:
    total = 0
    for start in range(len(s)):
        counts = [0] * 26
        for end in range(start, len(s)):
            counts[ord(s[end]) - ord("a")] += 1
            most, least = 0, len(s)
            for count in counts:
                if count == 0:
                    continue
                most = max(most, count)
                least = min(least, count)
            total += most - least
    return total`,
      java: `class Solution {
    public int beautySum(String s) {
        int total = 0;
        for (int start = 0; start < s.length(); start++) {
            int[] counts = new int[26];
            for (int end = start; end < s.length(); end++) {
                counts[s.charAt(end) - 'a']++;
                int most = 0, least = s.length();
                for (int count : counts) {
                    if (count == 0) continue;
                    most = Math.max(most, count);
                    least = Math.min(least, count);
                }
                total += most - least;
            }
        }
        return total;
    }
}`,
      cpp: `class Solution {
public:
    int beautySum(string& s) {
        int total = 0, n = (int)s.size();
        for (int start = 0; start < n; start++) {
            int counts[26] = {0};
            for (int end = start; end < n; end++) {
                counts[s[end] - 'a']++;
                int most = 0, least = n;
                for (int count : counts) {
                    if (count == 0) continue;
                    most = max(most, count);
                    least = min(least, count);
                }
                total += most - least;
            }
        }
        return total;
    }
};`,
    },
  },
  {
    slug: "decode-string",
    title: "Decode String",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "`s` is written in a short form where `k[part]` means `part` repeated `k` times. Groups may be nested, such as `2[a3[b]]`, and letters outside any brackets stand for themselves. Return the full string that `s` stands for.",
    constraints: [
      "1 ≤ s.length ≤ 100",
      "s holds lowercase letters, digits and square brackets, and is well formed",
      "Digits appear only as repeat counts, each from 1 to 100",
      "The decoded string has at most 10⁵ characters",
    ],
    examples: [
      { input: 's = "3[a]2[bc]"', output: '"aaabcbc"', explanation: "" },
      { input: 's = "3[a2[c]]"', output: '"accaccacc"', explanation: "The inner group becomes cc first, then acc is repeated three times." },
    ],
    signature: { kind: "function", name: "decodeString", params: [{ name: "s", type: "string" }], returns: "string" },
    tests: [
      { args: ["3[a]2[bc]"], expected: "aaabcbc" },
      { args: ["3[a2[c]]"], expected: "accaccacc" },
      { args: ["abc"], expected: "abc" },
      { args: ["2[abc]3[cd]ef"], expected: "abcabccdcdcdef" },
      { args: ["10[x]"], expected: "xxxxxxxxxx" },
      { args: ["1[m]n"], expected: "mn" },
      { args: ["z2[y]"], expected: "zyy" },
      { args: ["2[2[2[q]]]"], expected: "qqqqqqqq" },
    ],
    hints: [
      "The innermost group has to be expanded before the group around it.",
      "When a `[` opens, what do you need to remember so you can carry on after its `]`?",
      "Push the text built so far and the repeat count on a stack, start fresh inside, and combine on `]`.",
    ],
    approach:
      "Read the characters once, building the current piece of text. An opening bracket saves that text and the count on a stack; a closing bracket repeats the piece and attaches it to what was saved. The stack handles any depth of nesting.",
    optimalTime: "O(n + output length)",
    optimalSpace: "O(n + output length)",
    growth: { size: "characters in s", time: "n", space: "n", input: (n) => ["2[ab]".repeat(Math.max(1, Math.floor(n / 5)))] },
    solutions: {
      javascript: `function decodeString(s) {
  const stack = [];
  let text = "";
  let times = 0;
  for (const c of s) {
    if (c >= "0" && c <= "9") {
      times = times * 10 + Number(c);
    } else if (c === "[") {
      stack.push([text, times]);
      text = "";
      times = 0;
    } else if (c === "]") {
      const [before, repeats] = stack.pop();
      text = before + text.repeat(repeats);
    } else {
      text += c;
    }
  }
  return text;
}`,
      python: `def decode_string(s: str) -> str:
    stack = []
    parts = []
    times = 0
    for c in s:
        if c.isdigit():
            times = times * 10 + int(c)
        elif c == "[":
            stack.append((parts, times))
            parts = []
            times = 0
        elif c == "]":
            before, repeats = stack.pop()
            before.append("".join(parts) * repeats)
            parts = before
        else:
            parts.append(c)
    return "".join(parts)`,
      java: `class Solution {
    public String decodeString(String s) {
        Deque<StringBuilder> texts = new ArrayDeque<>();
        Deque<Integer> counts = new ArrayDeque<>();
        StringBuilder text = new StringBuilder();
        int times = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isDigit(c)) {
                times = times * 10 + (c - '0');
            } else if (c == '[') {
                texts.push(text);
                counts.push(times);
                text = new StringBuilder();
                times = 0;
            } else if (c == ']') {
                StringBuilder before = texts.pop();
                for (int k = counts.pop(); k > 0; k--) before.append(text);
                text = before;
            } else {
                text.append(c);
            }
        }
        return text.toString();
    }
}`,
      cpp: `class Solution {
public:
    string decodeString(string& s) {
        vector<pair<string, int>> saved;
        string text;
        int times = 0;
        for (char c : s) {
            if (isdigit(c)) {
                times = times * 10 + (c - '0');
            } else if (c == '[') {
                saved.push_back({move(text), times});
                text = "";
                times = 0;
            } else if (c == ']') {
                auto [before, repeats] = move(saved.back());
                saved.pop_back();
                for (int k = 0; k < repeats; k++) before += text;
                text = move(before);
            } else {
                text += c;
            }
        }
        return text;
    }
};`,
    },
  },
  {
    slug: "count-and-say",
    title: "Count and Say",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "A sequence of digit strings starts with `\"1\"`. Each next term reads the one before aloud: for every run of equal digits, write how long the run is and then the digit. So `\"1\"` is followed by `\"11\"` (one 1), then `\"21\"` (two 1s). Return the `n`th term.",
    constraints: ["1 ≤ n ≤ 20"],
    examples: [
      { input: "n = 4", output: '"1211"', explanation: "The third term 21 reads as one 2, one 1." },
      { input: "n = 1", output: '"1"', explanation: "" },
    ],
    signature: { kind: "function", name: "countAndSay", params: [{ name: "n", type: "int" }], returns: "string" },
    tests: [
      { args: [1], expected: "1" },
      { args: [4], expected: "1211" },
      { args: [2], expected: "11" },
      { args: [3], expected: "21" },
      { args: [5], expected: "111221" },
      { args: [6], expected: "312211" },
      { args: [8], expected: "1113213211" },
      { args: [10], expected: "13211311123113112211" },
    ],
    hints: [
      "There is no shortcut to the nth term: build the terms one after another.",
      "To read a term, walk it and measure each run of the same digit.",
      "At each run, append its length and then its digit to the next term.",
    ],
    approach:
      "Start from the first term and apply the reading rule `n - 1` times. Each round walks the current term once, jumping from one run to the next, and writes a count and a digit for each.",
    optimalTime: "O(total length of the terms), which grows about 1.3ⁿ",
    optimalSpace: "O(length of the nth term)",
    growth: { size: "the term number n", time: "2^n", space: "2^n", sizes: [4, 6, 8, 10, 12, 14, 16], input: (n) => [n] },
    solutions: {
      javascript: `function countAndSay(n) {
  let term = "1";
  for (let round = 1; round < n; round++) {
    const said = [];
    let start = 0;
    for (let i = 1; i <= term.length; i++) {
      if (term[i] !== term[start]) {
        said.push(i - start, term[start]);
        start = i;
      }
    }
    term = said.join("");
  }
  return term;
}`,
      python: `def count_and_say(n: int) -> str:
    term = "1"
    for _ in range(n - 1):
        said = []
        start = 0
        for i in range(1, len(term) + 1):
            if i == len(term) or term[i] != term[start]:
                said.append(str(i - start))
                said.append(term[start])
                start = i
        term = "".join(said)
    return term`,
      java: `class Solution {
    public String countAndSay(int n) {
        String term = "1";
        for (int round = 1; round < n; round++) {
            StringBuilder said = new StringBuilder();
            int start = 0;
            for (int i = 1; i <= term.length(); i++) {
                if (i == term.length() || term.charAt(i) != term.charAt(start)) {
                    said.append(i - start).append(term.charAt(start));
                    start = i;
                }
            }
            term = said.toString();
        }
        return term;
    }
}`,
      cpp: `class Solution {
public:
    string countAndSay(int n) {
        string term = "1";
        for (int round = 1; round < n; round++) {
            string said;
            int start = 0;
            for (int i = 1; i <= (int)term.size(); i++) {
                if (i == (int)term.size() || term[i] != term[start]) {
                    said += to_string(i - start);
                    said += term[start];
                    start = i;
                }
            }
            term = said;
        }
        return term;
    }
};`,
    },
  },
  {
    slug: "reorganize-string",
    title: "Reorganize String",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "Rearrange the letters of `s` so that no two neighbouring letters are the same, using every letter exactly once. Return any such arrangement, or `\"\"` if none exists.",
    constraints: ["1 ≤ s.length ≤ 500", "s holds only lowercase English letters"],
    examples: [
      { input: 's = "aab"', output: '"aba"', explanation: "" },
      { input: 's = "aaab"', output: '""', explanation: "Three a cannot be kept apart by a single b." },
    ],
    signature: { kind: "function", name: "reorganizeString", params: [{ name: "s", type: "string" }], returns: "string" },
    match: "rearranged",
    tests: [
      { args: ["aab"], expected: "aba" },
      { args: ["aaab"], expected: "" },
      { args: ["a"], expected: "a" },
      { args: ["aa"], expected: "" },
      { args: ["abbbbcc"], expected: "babcbcb" },
      { args: ["vvvlo"], expected: "vlvov" },
      { args: ["aabbcc"], expected: "abcabc" },
      { args: ["zzzzyyyx"], expected: "zyzyzyzx" },
      { args: ["abbccc"], expected: "cacbcb" },
    ],
    hints: [
      "Which letter can make the task impossible, and how many copies are too many?",
      "A letter fits only if it appears no more than half the length, rounded up.",
      "Write the most frequent letter at positions 0, 2, 4 and so on, then keep filling the same way with the rest, moving to position 1 after the end.",
    ],
    approach:
      "Count the letters; if one needs more than every other position, there is no answer. Otherwise place that letter on the even positions first and pour the others into what remains, even positions before odd ones, so equal letters never touch.",
    optimalTime: "O(n)",
    optimalSpace: "O(n) for the answer",
    growth: { size: "characters in s", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => "abac"[i % 4]).join("")] },
    solutions: {
      javascript: `function reorganizeString(s) {
  const counts = new Array(26).fill(0);
  for (const c of s) counts[c.charCodeAt(0) - 97]++;
  let top = 0;
  for (let i = 1; i < 26; i++) {
    if (counts[i] > counts[top]) top = i;
  }
  if (counts[top] > Math.ceil(s.length / 2)) return "";
  const result = new Array(s.length);
  let at = 0;
  function place(letter) {
    while (counts[letter] > 0) {
      result[at] = String.fromCharCode(97 + letter);
      counts[letter]--;
      at += 2;
      if (at >= s.length) at = 1;
    }
  }
  place(top);
  for (let i = 0; i < 26; i++) place(i);
  return result.join("");
}`,
      python: `def reorganize_string(s: str) -> str:
    counts = [0] * 26
    for c in s:
        counts[ord(c) - ord("a")] += 1
    top = counts.index(max(counts))
    if counts[top] > (len(s) + 1) // 2:
        return ""
    result = [""] * len(s)
    at = 0
    for letter in [top] + list(range(26)):
        while counts[letter] > 0:
            result[at] = chr(ord("a") + letter)
            counts[letter] -= 1
            at += 2
            if at >= len(s):
                at = 1
    return "".join(result)`,
      java: `class Solution {
    private final int[] counts = new int[26];
    private char[] result;
    private int at = 0;

    public String reorganizeString(String s) {
        for (int i = 0; i < s.length(); i++) counts[s.charAt(i) - 'a']++;
        int top = 0;
        for (int i = 1; i < 26; i++) {
            if (counts[i] > counts[top]) top = i;
        }
        if (counts[top] > (s.length() + 1) / 2) return "";
        result = new char[s.length()];
        place(top);
        for (int i = 0; i < 26; i++) place(i);
        return new String(result);
    }

    private void place(int letter) {
        while (counts[letter] > 0) {
            result[at] = (char) ('a' + letter);
            counts[letter]--;
            at += 2;
            if (at >= result.length) at = 1;
        }
    }
}`,
      cpp: `class Solution {
    int counts[26] = {0};
    string result;
    int at = 0;

    void place(int letter) {
        while (counts[letter] > 0) {
            result[at] = (char)('a' + letter);
            counts[letter]--;
            at += 2;
            if (at >= (int)result.size()) at = 1;
        }
    }

public:
    string reorganizeString(string& s) {
        for (char c : s) counts[c - 'a']++;
        int top = 0;
        for (int i = 1; i < 26; i++) {
            if (counts[i] > counts[top]) top = i;
        }
        if (counts[top] > ((int)s.size() + 1) / 2) return "";
        result.assign(s.size(), ' ');
        place(top);
        for (int i = 0; i < 26; i++) place(i);
        return result;
    }
};`,
    },
  },
  {
    slug: "repeated-string-match",
    title: "Repeated String Match",
    difficulty: "medium",
    topic: "Strings",
    statement:
      "Write `a` several times in a row, end to end. Return the smallest number of copies for which `b` appears as a substring of the result. Return `-1` if `b` never appears, however many copies you use.",
    constraints: ["1 ≤ a.length, b.length ≤ 10⁴", "a and b hold only lowercase English letters"],
    examples: [
      { input: 'a = "abcd", b = "cdabcdab"', output: "3", explanation: "b sits inside abcdabcdabcd, but not inside two copies." },
      { input: 'a = "abc", b = "xyz"', output: "-1", explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "repeatedStringMatch",
      params: [
        { name: "a", type: "string" },
        { name: "b", type: "string" },
      ],
      returns: "int",
    },
    tests: [
      { args: ["abcd", "cdabcdab"], expected: 3 },
      { args: ["a", "aa"], expected: 2 },
      { args: ["abc", "xyz"], expected: -1 },
      { args: ["a", "a"], expected: 1 },
      { args: ["aaa", "aa"], expected: 1 },
      { args: ["abc", "cabcabca"], expected: 4 },
      { args: ["ab", "ba"], expected: 2 },
      { args: ["abc", "ba"], expected: -1 },
      { args: ["aab", "b"], expected: 1 },
      { args: ["abaabaa", "aabaaab"], expected: 2 },
    ],
    hints: [
      "The copies must be at least long enough to hold `b`. How many more than that could ever help?",
      "A first match starts inside the first copy, so it ends within `a.length + b.length` characters.",
      "Search for `b` in that stretch, reading `a` in a circle. A prefix table for `b` avoids starting over after a mismatch.",
    ],
    approach:
      "Treat `a` as repeating forever and run a prefix-table (KMP) search for `b` over the first `a.length + b.length - 1` characters, which covers every possible starting point. The position where the match ends tells how many copies were needed.",
    optimalTime: "O(a + b)",
    optimalSpace: "O(b)",
    growth: { size: "characters in b (a is four letters)", time: "n", space: "n", input: (n) => ["abcd", "abcd".repeat(Math.ceil(n / 4)).slice(0, n)] },
    solutions: {
      javascript: `function repeatedStringMatch(a, b) {
  const back = new Array(b.length).fill(0);
  for (let i = 1, k = 0; i < b.length; i++) {
    while (k > 0 && b[i] !== b[k]) k = back[k - 1];
    if (b[i] === b[k]) k++;
    back[i] = k;
  }
  for (let i = 0, k = 0; i < a.length + b.length - 1; i++) {
    const c = a[i % a.length];
    while (k > 0 && c !== b[k]) k = back[k - 1];
    if (c === b[k]) k++;
    if (k === b.length) return Math.floor(i / a.length) + 1;
  }
  return -1;
}`,
      python: `def repeated_string_match(a: str, b: str) -> int:
    back = [0] * len(b)
    k = 0
    for i in range(1, len(b)):
        while k > 0 and b[i] != b[k]:
            k = back[k - 1]
        if b[i] == b[k]:
            k += 1
        back[i] = k
    k = 0
    for i in range(len(a) + len(b) - 1):
        c = a[i % len(a)]
        while k > 0 and c != b[k]:
            k = back[k - 1]
        if c == b[k]:
            k += 1
        if k == len(b):
            return i // len(a) + 1
    return -1`,
      java: `class Solution {
    public int repeatedStringMatch(String a, String b) {
        int[] back = new int[b.length()];
        for (int i = 1, k = 0; i < b.length(); i++) {
            while (k > 0 && b.charAt(i) != b.charAt(k)) k = back[k - 1];
            if (b.charAt(i) == b.charAt(k)) k++;
            back[i] = k;
        }
        for (int i = 0, k = 0; i < a.length() + b.length() - 1; i++) {
            char c = a.charAt(i % a.length());
            while (k > 0 && c != b.charAt(k)) k = back[k - 1];
            if (c == b.charAt(k)) k++;
            if (k == b.length()) return i / a.length() + 1;
        }
        return -1;
    }
}`,
      cpp: `class Solution {
public:
    int repeatedStringMatch(string& a, string& b) {
        int n = (int)a.size(), m = (int)b.size();
        vector<int> back(m, 0);
        for (int i = 1, k = 0; i < m; i++) {
            while (k > 0 && b[i] != b[k]) k = back[k - 1];
            if (b[i] == b[k]) k++;
            back[i] = k;
        }
        for (int i = 0, k = 0; i < n + m - 1; i++) {
            char c = a[i % n];
            while (k > 0 && c != b[k]) k = back[k - 1];
            if (c == b[k]) k++;
            if (k == m) return i / n + 1;
        }
        return -1;
    }
};`,
    },
  },
];
