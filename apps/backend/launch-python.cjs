const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const isWindows = process.platform === "win32";
const virtualEnvPython = path.join(root, ".venv", isWindows ? "Scripts" : "bin", isWindows ? "python.exe" : "python");
let command;
let args;

if (existsSync(virtualEnvPython)) {
  command = virtualEnvPython;
  args = process.argv.slice(2);
} else if (isWindows) {
  command = "py";
  args = process.argv.slice(2);
} else {
  command = "python3";
  args = process.argv.slice(2);
}

const child = spawn(command, args, { cwd: root, stdio: "inherit" });
child.on("error", (error) => {
  console.error(`Could not start Python (${command}): ${error.message}`);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
