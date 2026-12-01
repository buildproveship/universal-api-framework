#!/usr/bin/env node
// Claude Code PreToolUse hook for the Bash tool (owner CI decision, 1 Dec 2026, RRDPLAT-187): the git hooks are the
// only gate, so an agent must never skip them. Refuses a command that uses `--no-verify`, `git commit -n`, `HUSKY=0`
// or a `core.hooksPath` override (`-c core.hooksPath=…` included). Self-contained: `buildproveship-guardrails sync`
// copies this file byte for byte to `.claude/hooks/no-bypass.js` in every repo, where `.claude/settings.json` runs it.
// A command that only mentions one of these words (a commit message, a PR body) is refused too: rephrase it.
import { readFileSync } from "node:fs";

// Commit options that take a value: a letter after one of them belongs to the value, not to another flag.
const COMMIT_VALUE_FLAGS = "mFCctSu";

/**
 * Split a shell command into words, honouring quotes. `;`, `&`, `|`, newlines and parentheses end a command.
 * @param {string} command
 * @returns {{ words: string[]; quoted: string[] }[]} commands: their words, and the text of the words that were quoted
 */
function parse(command) {
  /** @type {{ words: string[]; quoted: string[] }[]} */
  const commands = [];
  let words = /** @type {string[]} */ ([]);
  let quoted = /** @type {string[]} */ ([]);
  let word = "";
  let inWord = false;
  let quote = "";
  let wasQuoted = false;
  const endWord = () => {
    if (inWord) {
      words.push(word);
      if (wasQuoted) quoted.push(word);
    }
    word = "";
    inWord = false;
    wasQuoted = false;
  };
  const endCommand = () => {
    endWord();
    if (words.length > 0) commands.push({ words, quoted });
    words = [];
    quoted = [];
  };
  for (const char of command) {
    if (quote) {
      if (char === quote) quote = "";
      else word += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      inWord = true;
      wasQuoted = true;
    } else if (/[;&|\n()]/.test(char)) endCommand();
    else if (/\s/.test(char)) endWord();
    else {
      word += char;
      inWord = true;
    }
  }
  endCommand();
  return commands;
}

/**
 * @param {string[]} words one command's words, after `commit`
 * @returns {boolean} true when a short option cluster holds `n` (`-n`, `-an`, `-nm`): git's short form of the bypass
 */
function commitSkipsHooks(words) {
  for (const word of words) {
    if (word === "--") return false;
    if (!/^-[A-Za-z]/.test(word)) continue;
    for (const flag of word.slice(1)) {
      if (flag === "n") return true;
      if (COMMIT_VALUE_FLAGS.includes(flag)) break;
    }
  }
  return false;
}

/**
 * @param {string} command a Bash command line
 * @param {number} [depth] how many quoted strings deep (`bash -c "git commit -n"`) the search has gone
 * @returns {string | undefined} why the command bypasses the git hooks; undefined when it does not
 */
export function bypassReason(command, depth = 0) {
  if (/(^|[\s'"])--no-verify(?![\w-])/.test(command)) return "--no-verify";
  if (/(^|[\s;&|('"])HUSKY=["']?0(?![\w.])/.test(command)) return "HUSKY=0";
  if (/core\.hookspath/i.test(command)) return "a core.hooksPath override";
  for (const { words, quoted } of parse(command)) {
    const commit = words.indexOf("commit");
    if (
      commit > 0 &&
      words.slice(0, commit).some((word) => /(^|\/)git$/.test(word)) &&
      commitSkipsHooks(words.slice(commit + 1))
    )
      return "git commit -n";
    if (depth < 3) {
      for (const inner of quoted) {
        const reason = bypassReason(inner, depth + 1);
        if (reason) return reason;
      }
    }
  }
  return undefined;
}

/**
 * The refusal text Claude Code shows the agent.
 * @param {string} reason
 */
function refusal(reason) {
  return `Blocked: this command bypasses the git hooks (${reason}). The pre-commit and pre-push hooks are the only gate (owner CI decision, 1 Dec 2026); never skip, disable or redirect them. Fix what the hook reports, or stop and say the hook looks wrong.`;
}

if (import.meta.main) {
  /** @type {{ tool_name?: string; tool_input?: { command?: unknown } }} */
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    // Unreadable hook input is not a Bash command; let the tool call through.
  }
  const command = input.tool_input?.command;
  const reason =
    input.tool_name === "Bash" && typeof command === "string"
      ? bypassReason(command)
      : undefined;
  if (reason) {
    // Exit code 2 blocks the tool call and shows stderr to the agent.
    console.error(refusal(reason));
    process.exitCode = 2;
  }
}
