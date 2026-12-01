import type { ToolCategory } from "@afteroffice/core";

const CATEGORY_BY_TOOL: ReadonlyMap<string, ToolCategory> = new Map([
  ["edit", "edit"],
  ["write", "edit"],
  ["multiedit", "edit"],
  ["notebookedit", "edit"],
  ["patch", "edit"],
  ["apply_patch", "edit"],
  ["write_file", "edit"],
  ["replace", "edit"],
  ["edit_file", "edit"],
  ["create_file", "edit"],
  ["bash", "bash"],
  ["shell", "bash"],
  ["shell_command", "bash"],
  ["exec_command", "bash"],
  ["run_shell_command", "bash"],
  ["read", "read"],
  ["read_file", "read"],
  ["read_many_files", "read"],
  ["grep", "search"],
  ["glob", "search"],
  ["ls", "search"],
  ["list", "search"],
  ["list_directory", "search"],
  ["search_file_content", "search"],
  ["webfetch", "web"],
  ["websearch", "web"],
  ["web_fetch", "web"],
  ["google_web_search", "web"],
  ["task", "subagent"],
  ["agent", "subagent"],
]);

export function mapToolNameToCategory(toolName: string): ToolCategory {
  return CATEGORY_BY_TOOL.get(toolName.toLowerCase()) ?? "other";
}
