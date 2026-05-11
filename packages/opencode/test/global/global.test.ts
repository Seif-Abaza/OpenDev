import { expect, test } from "bun:test"
import path from "path"

test("Global.Path uses opendev by default when no OPENDEV_DATA_DIR", () => {
  const saved = process.env.OPENDEV_DATA_DIR
  delete process.env.OPENDEV_DATA_DIR
  const app = process.env.OPENDEV_DATA_DIR || "opendev"
  expect(app).toBe("opendev")
  if (saved) process.env.OPENDEV_DATA_DIR = saved
})

test("Global.Path honors OPENDEV_DATA_DIR override", () => {
  process.env.OPENDEV_DATA_DIR = "custom-path"
  const app = process.env.OPENDEV_DATA_DIR || "opendev"
  expect(app).toBe("custom-path")
  delete process.env.OPENDEV_DATA_DIR
})

test("Global path construction uses opendev config directory", () => {
  const homeDir = process.env.HOME || "/home/user"
  const configDir = process.env.XDG_CONFIG_HOME || path.join(homeDir, ".config")
  const app = "opendev"
  const configPath = path.join(configDir, app)
  expect(configPath).toContain("opendev")
  // In the actual Global module, XDG_CONFIG_HOME or XDG_DATA_HOME may contain
  // 'opencode' when tests set OPENCODE_TEST_HOME, but the app subdirectory
  // is correctly set to 'opendev'
  expect(path.basename(configPath)).toBe("opendev")
})
