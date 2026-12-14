# Where Specnaut Project credentials are stored

`specnaut project login` (#353) — or its top-level alias **`specnaut login`** — obtains an access
token and a refresh token for your Specnaut Project deployment. Those are secrets; this page
explains where they are kept at rest and how to control it. (To connect from scratch, run
`specnaut init --backlog project` then `specnaut login`.)

## Login discloses its target before authenticating

Before opening the browser, login prints the deployment URL it is about to authenticate against and
where that URL came from, and asks for confirmation the **first** time you authenticate against a
URL supplied by a project's `.specnaut/backlog-config.yml` (#400) — so a cloned repo can't silently
redirect your login at an attacker host:

```
Connecting to:  https://board.example.com
Source:         project config (.specnaut/backlog-config.yml)
```

An explicit `--api-url <url>`, an interactively-typed URL, and re-login to a deployment you've used
before proceed without the prompt.

## Two backends, selected automatically

On every command, Specnaut picks a credential store for the current machine and session:

| Backend                     | When it is used                                                                   | Where the secret lives                                                                  |
| --------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **OS keychain** (preferred) | A keyring is reachable (desktop, unlocked session)                                | macOS Keychain · Linux libsecret (gnome-keyring / KWallet) · Windows Credential Manager |
| **`0600` file** (fallback)  | No reachable keyring — headless servers, CI, SSH sessions, or a build without FFI | `~/.specnaut/credentials.json`, mode `0600` inside a `0700` directory                   |

`specnaut project login` prints which store secured your token:

```
✓ authenticated with Specnaut Project
  credentials stored in the OS keychain
```

or, on a headless box:

```
✓ authenticated with Specnaut Project
  credentials stored in ~/.specnaut/credentials.json (0600 — no OS keychain available)
```

The selection is made **per invocation** — a token written under one environment is never silently
served from a different store under another.

## How the keychain is reached (and what it never does)

The keychain is accessed through the platform's **native API via Deno FFI** (`SecKeychain*` on
macOS, `secret_password_*` on Linux, `Cred*W` on Windows). The secret is only ever passed as an
in-process function argument — it is **never** handed to a spawned process. In particular Specnaut
does not shell out to `security -w`, `secret-tool store`, or `cmdkey /pass:`, all of which would
expose the token on the process command line (readable by `ps`).

The keychain path needs the `--allow-ffi` permission, which the released binary ships with. If FFI
is unavailable (a custom build without the flag, or a sandbox that denies it), Specnaut falls back
to the `0600` file — login still succeeds.

## Headless / CI

Set `SPECNAUT_PROJECT_TOKEN` to a Specnaut Project API token. This is the supported path for CI and
unattended VMs. When the token is accepted for the deployment, it bypasses both stores: no keychain
access is attempted.

Unlike a stored credential, this token is bound to no deployment, so Specnaut sends it only to
Specnaut Project itself (`https://api.specnaut.com`) or to the deployment the environment names in
`SPECNAUT_PROJECT_API_URL`. An `api_url` set in the repository's `backlog-config.yml`, or passed on
a command line the repository runs, never receives it: a repository cannot redirect your CI token. A
self-hosted deployment in CI sets both variables.

When the token is refused, Specnaut warns on stderr and uses your own login for that deployment, if
you have one, reading the stores as usual. Otherwise the command fails as not authenticated.

Specnaut follows no redirect from a Specnaut Project API URL, so `api_url` must be the final
address.

Before 11.0 these variables were `SPECNAUT_CLOUD_TOKEN` and `SPECNAUT_CLOUD_API_URL`. Those names
are still read when the new ones are unset, so an existing CI keeps working; rename them when you
next touch it.

## Upgrading from a file-only version

Earlier versions stored credentials only in `~/.specnaut/credentials.json`. There is **no automatic
migration** into the keychain — simply run `specnaut project login` once more on a machine with a
keyring and the token is re-stored in the OS keychain. The old file entry can be removed with
`specnaut project logout` beforehand if you want a clean slate.

## Upgrading from 10.x

The 11.0 rename needs no new login. The keychain item moves to its new name (`specnaut-project`) the
first time the CLI reads it.

## Multiple deployments

Both stores key credentials by the deployment's API base URL, so one machine can hold tokens for
several Specnaut Project deployments without collision.
