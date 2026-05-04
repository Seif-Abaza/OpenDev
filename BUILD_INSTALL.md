# Build & Install

## Quick Install (Pre-built)

```bash
curl -fsSL https://opencode.ai/install | bash
```

Or via package managers:

```bash
npm i -g opencode-ai@latest
brew install anomalyco/tap/opencode
sudo pacman -S opencode
mise use -g opencode
```

## Build from Source

### Prerequisites

- **Bun 1.3+** ([install](https://bun.sh))

### Setup

```bash
git clone https://github.com/anomalyco/opencode.git
cd opencode
bun install
```

### Development

```bash
bun dev                    # run from source (default: packages/opencode)
bun dev <directory>        # run in a specific directory
bun dev serve              # headless API server on :4096
bun dev web                # server + web UI
```

### Production Build

Build a standalone executable:

```bash
./packages/opencode/script/build.ts --single
```

The binary is output to `packages/opencode/dist/opencode-<platform>/bin/opencode`.

Platform examples:

- `darwin-arm64` — macOS Apple Silicon
- `darwin-x64` — macOS Intel
- `linux-x64` — Linux
- `win32-x64` — Windows

### Desktop App (Tauri)

```bash
bun run --cwd packages/desktop tauri dev      # dev mode
bun run --cwd packages/desktop tauri build     # production bundle
```

Requires the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) (Rust toolchain).

### Typecheck

```bash
bun typecheck          # all packages (turbo)
cd packages/opencode && bun tsgo --noEmit   # core only
```

### Testing

```bash
cd packages/opencode && bun test --timeout 30000   # unit tests
cd packages/app && bun run test:e2e                 # E2E (Playwright)
```

## Install Custom Build

After building, either:

1. Add the binary to your `$PATH`:

   ```bash
   export PATH="$PWD/packages/opencode/dist/opencode-$(uname -s | tr A-Z a-z)-$(uname -m)/bin:$PATH"
   ```

2. Copy it to a system directory:

   ```bash
   cp packages/opencode/dist/opencode-*/bin/opencode ~/.local/bin/
   ```

3. Run directly:
   ```bash
   ./packages/opencode/dist/opencode-*/bin/opencode
   ```
