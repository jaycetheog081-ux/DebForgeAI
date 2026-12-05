
import {
  MAX_FILE_SIZE,
  MAX_TOTAL_SIZE,
  type TweakProject
} from "./debforge";

const validPath = /^[a-zA-Z0-9._/-]+$/;

export function validateProject(project: TweakProject) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();

  if (!/^[a-zA-Z0-9.-]+$/.test(project.bundleId)) {
    errors.push("Invalid bundle identifier.");
  }

  if (!/^[a-zA-Z0-9._+-]+$/.test(project.version)) {
    errors.push("Invalid package version.");
  }

  if (project.files.length === 0) {
    errors.push("Project contains no files.");
  }

  if (project.files.length > 40) {
    errors.push("Too many project files.");
  }

  let totalSize = 0;

  for (const file of project.files) {
    if (!validPath.test(file.path)) {
      errors.push(`Invalid file path: ${file.path}`);
      continue;
    }

    if (
      file.path.startsWith("/") ||
      file.path.split("/").includes("..") ||
      file.path.includes("\\")
    ) {
      errors.push(`Unsafe file path: ${file.path}`);
    }

    if (seen.has(file.path)) {
      errors.push(`Duplicate file: ${file.path}`);
    }

    seen.add(file.path);

    const size = Buffer.byteLength(file.content, "utf8");
    totalSize += size;

    if (size > MAX_FILE_SIZE) {
      errors.push(`File too large: ${file.path}`);
    }
  }

  if (totalSize > MAX_TOTAL_SIZE) {
    errors.push("Project exceeds the total size limit.");
  }

  if (!project.files.some(f => f.path === "Makefile")) {
    warnings.push("Makefile is missing.");
  }

  if (!project.files.some(f => f.path === "control")) {
    warnings.push("Debian control metadata is missing.");
  }

  if (
    project.rootless &&
    !project.dependencies.some(d => d.toLowerCase().includes("ellekit"))
  ) {
    warnings.push(
      "Rootless tweak: verify the hooking framework dependency."
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
