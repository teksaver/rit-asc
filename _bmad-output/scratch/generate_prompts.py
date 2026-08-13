import os

skill_root = "/Users/stenier/Progra/RouteIn/.agent/skills/bmad-code-review"
spec_file = "/Users/stenier/Progra/RouteIn/_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md"
diff_path = "/Users/stenier/Progra/RouteIn/_bmad-output/scratch/review_diff.diff"

with open(diff_path, "r") as f:
    diff_output = f.read()

prompts = {
    "blind-hunter": f"""Conduct a review of CONTENT.
Look for what's missing, not only what's wrong.
Find at least ten issues to fix or improve.
Output a Markdown list of findings only — no severity, priority, or ranking.
If the content is empty, stop and say so.
If you have zero findings, re-check and keep thinking; do not stop with an empty list.

CONTENT:
{diff_output}

Do not invoke any skill. Return only the review result.
""",

    "edge-case-hunter": f"""Read `{skill_root}/review-prompts/edge-case-hunter.md` completely and follow it as your review instructions.

Review content:

{diff_output}

Do not invoke any skill. If the instruction file is unreadable, report that exact failure and stop. Return only the review result.
""",

    "verification-gap": f"""Read `{skill_root}/review-prompts/verification-gap.md` completely and follow it as your review instructions.

Review content:

{diff_output}

Do not invoke any skill. If the instruction file is unreadable, report that exact failure and stop. Return only the review result.
""",

    "acceptance-auditor": f"""You are an Acceptance Auditor. Review the provided diff against `{spec_file}` and any loaded context docs. Check for: violations of acceptance criteria, deviations from spec intent, missing implementation of specified behavior, contradictions between spec constraints and actual code. Output findings as a Markdown list. Each finding: one-line title, which AC/constraint it violates, and evidence from the diff.

Diff:

{diff_output}
"""
}

for name, content in prompts.items():
    with open(f"/Users/stenier/Progra/RouteIn/_bmad-output/scratch/prompt-{name}.txt", "w") as f:
        f.write(content)
