# Generated CLI reference (do not edit by hand)

The `.md` files in this directory are the output of
`keploy gen-docs` (a hidden command in keploy/keploy, #5734) run
against the cobra command tree on keploy main: one file per public
command, with the generator's date footer normalised away so
re-runs over an unchanged tree are byte-identical.

They are committed here purely as a drift-detection golden for the
[CLI reference drift](../.github/workflows/cli-reference-drift.yml)
workflow — they are not built into the site. When that lane goes
red, download its `cli-docs` artifact, replace the `.md` files here
with the artifact's contents (keeping this README), and commit.

Because the files must stay byte-identical to the generator's
output, this directory is listed in `.prettierignore`.
