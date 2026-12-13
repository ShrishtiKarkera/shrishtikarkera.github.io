**TL;DR**: I've been reading the [Freehand paper](https://alphaxiv.org/abs/2612.02442) from Microsoft and university collaborators, and it changed how I think about agent design. They built a deliberately minimal harness: one `bash` tool, a ~200-word prompt, a transcript the model can edit itself, and a meter for tokens and cost. With frontier models it beat each model's *own* first-party harness (Codex, Claude Code, Gemini CLI) in all 11 settings they tested, by 5.1 points on average and at roughly half the cost per task. With weaker models the result flipped. My takeaway: scaffolding is a decision you make per model, and you have to re-check it every time you upgrade.

## Why I started thinking about this

I build LLM pipelines for document extraction, and one question keeps coming up: **how much structure should I put around the model?** Do I write a detailed step-by-step prompt, define lots of narrow tools, and hard-code retries and timeouts? Or do I trust the model and keep things thin?

Rich Sutton's [Bitter Lesson](https://www.wikiwand.com/en/articles/Bitter_lesson) argues that general methods which scale with compute eventually beat methods built on hand-crafted human knowledge. The Freehand authors apply that argument to the **harness**, meaning everything we wrap around the model: the system prompt, the tools, the loop, timeouts, and context compaction.

There were hints of this before. Philipp Schmid's [essay on agent harnesses](https://www.philschmid.de/agent-harness-2026) argued that harnesses need to stay lightweight to survive the Bitter Lesson. He pointed to Vercel removing 80% of its agent tools and Manus rebuilding its harness five times in six months. In September, an [EPFL/Apple paper on autonomous ML engineering](https://arxiv.org/pdf/2609.40303) found that a minimal coding-agent harness matched or beat elaborate open-source harnesses on almost every model it tested, and concluded that the backbone model drives performance. Freehand is the cleanest controlled test of the idea I've seen so far.

## What Freehand actually is

The [project page](https://microsoft.github.io/FreeHand/) sums it up in one rule: give the model a shell, its own memory, and a meter, and let it decide everything else.

- **Shell:** a single `bash(command, timeout_s?)` tool. The *model* picks each command's timeout, and there are no task-specific wrapper tools.
- **Memory:** the conversation is a `transcript.json` the model can prune or reorganize itself, with no auto-compaction at a fixed threshold.
- **Meter:** a one-line footer after every turn showing turn count, context size, tokens, cost and elapsed time. It gives feedback without telling the model what to do with it.
- **Prompt:** about 200 words that *describe* the environment. It contains no workflows, rules or reminders.

For comparison, the authors' [audit of mainstream harnesses](https://hyper.ai/en/papers/2612.02442) found 4 to 34 default tools and static prompt prefixes of up to ~15K tokens.

The way I picture it: most harnesses treat the model like a new hire with a 3,000-word checklist, twenty single-purpose tools, and a supervisor who interrupts every 30 seconds. Freehand treats it like a senior engineer: here's a terminal, a notebook and a budget, go.

## The results

They tested five benchmarks (Terminal-Bench 4, Terminal-Bench Science, Agents' Last Exam, OSWorld 2.1 and AutomationBench) against first-party harnesses, third-party ones like OpenCode and Pi, and mini-swe-agent. Freehand had the top score and the lowest cost in all 11 frontier settings, at $3.89 vs $7.14 per task at list prices. (Different versions of the abstract quote the saving as 45% or 49%, so "roughly half" is the safe summary.)

The part I found most interesting is the **reversal** on Terminal-Bench 4 (first-party harness vs Freehand):

| Model | First-party | Freehand |
|---|---|---|
| DeepSeek V4.1 Flash | 28.9 | 23.8 |
| GPT-6 Sol | 34.9 | 29.2 |
| Claude Sonnet 5.5 | 41.6 | 34.9 |
| Gemini 4 Carbon | 49.5 | 57.1 |
| GPT-6-astra | 54.6 | 57.1 |
| Claude Opus 5.5 | 54.9 | 61.9 |

For weaker models, presets are a crutch. For frontier models, they become a cage.

The case studies on the [project page](https://microsoft.github.io/FreeHand/) make this concrete:

- **Fixed timeouts cause polling loops.** mini-swe-agent's 30-second cap led to 334 polling steps on one task: 403 calls, $71.45. Freehand did it in 42 calls for $2.47.
- **PDF parsing** (this one caught my eye given what I work on). On a 10-K parsing task, OpenCode used 9.09M input tokens ($13.09) and Freehand used 1.16M ($2.66), with essentially the same score.
- **GUI automation.** On one OSWorld booking task, Codex made 430 calls over 76 minutes and failed. Freehand finished in 21 minutes for $9.95 and succeeded.
- **Prompt-induced refusals.** A ~3,000-word harness prompt caused false refusals on a harmless molecular-docking task in 10 of 10 runs. With Freehand's prompt, all 10 passed.

The [ablations](https://alphaxiv.org/abs/2612.02442) were interesting too. Replacing self-managed context with auto-compaction at 90% kept scores flat but raised cost by 18% on one benchmark. Adding Codex's prompt and tools back into the Freehand loop lowered scores and significantly raised cost, though the score drops didn't survive multiple-comparison correction.

## What I'm taking away from this

The most useful idea for me is a distinction the paper implies but never states outright. Harness structure comes in two kinds:

1. **Structure that tells the model *how to work*:** step-by-step workflows, narrow wrapper tools, fixed timeouts, compaction thresholds, reminders. This is what Freehand strips out, and it ages badly as models improve.
2. **Structure that encodes *constraints from outside the task*:** sandboxing, permissions, data boundaries, audit logs, budget caps, deterministic output validation. Freehand doesn't touch any of this. The authors say directly that permissions and sandboxing remain environment-level concerns.

The tooling released the same week fits this split. According to [this roundup](https://munderdiffl.in/blog/agent-tools-today-2026-12-02/), [Codex rust-v0.173.0](https://github.com/openai/codex/releases/tag/rust-v0.173.0) now lets a failed PreToolUse hook *block* a tool call, and [Claude Code](https://github.com/anthropics/claude-code/releases/tag/v2.1.334) and the [OpenAI Agents SDK](https://github.com/openai/openai-agents-python/releases/tag/v0.26.2) both shipped hook and approval changes. Policy is moving out of the prompt and into the environment boundary.

For anyone building document pipelines in a regulated domain like healthcare, here's how I'd apply it:

- **Keep deterministic steps where determinism is the requirement:** retrieval of the rules or criteria, schema validation of outputs, sensitive-data handling, audit logging. That's type-2 structure, and it stays.
- **Be skeptical of type-1 structure inside the LLM reasoning steps:** long instruction prompts, many narrow tools, hand-coded retry logic. Build a "thin" variant and A/B test it against your eval set.
- **Make the decision per model.** If some steps run on smaller or cheaper models, the reversal suggests scaffolding may still pay off there. Re-test whenever you change models.
- **Measure token cost, not just accuracy.** Freehand's biggest wins were often cost. Its [cumulative input tokens](https://hyper.ai/en/papers/2612.02442) were 44–91% lower.


## Caveats

- **The benchmarks are terminal, GUI and automation tasks**, not regulated, repeatable pipelines where auditability matters as much as accuracy. The paper also [cites work](https://alphaxiv.org/abs/2612.02442) (Hu et al.) finding that complex harnesses *can* help stronger models on open-ended repository tasks.
- **The reversal isn't equally strong everywhere.** It's significant for the Claude family and pooled across families, but only borderline for GPT (p = .053). The authors don't claim a universal capability threshold.
- **Cost isn't time.** The cost figure is price per task. Freehand's runtime was usually lower, but not in every cell.
- **The ablation is bundled.** It tests prompt and tools together, so it can't tell you which one causes the drop.
- **Safety wasn't evaluated.** The benchmarks ran in isolated containers. The public Freehand app runs commands with your own permissions and no sandbox, so unrestricted bash in production needs a real sandbox.

## What I'll be watching

- Whether Codex, Claude Code and Gemini CLI slim down their default prompts and tools in response.
- Replications on enterprise workflows and on the smaller models where the crossover happens.
- **Capability-adaptive harnesses** that scale their own scaffolding up or down depending on the model.
- The [Freehand code on GitHub](https://github.com/microsoft/FreeHand), if you want to try it yourself. Check the sandboxing first.

**My one-line summary:** build guardrails into the environment, not instructions into the prompt, and re-test your scaffolding every time the model changes.

---

**Sources**
- [Freehand project page (Microsoft)](https://microsoft.github.io/FreeHand/)
- [Freehand paper, arXiv 2612.02442 (alphaXiv)](https://alphaxiv.org/abs/2612.02442)
- [Freehand summary (hyper.ai)](https://hyper.ai/en/papers/2612.02442)
- [How Much of a Harness Does a Strong Agent Need for Autonomous ML Engineering? (arXiv 2609.40303)](https://arxiv.org/pdf/2609.40303)
- [Philipp Schmid: The importance of Agent Harness in 2026](https://www.philschmid.de/agent-harness-2026)
- [Agent Tools Today, Dec 2, 2026](https://munderdiffl.in/blog/agent-tools-today-2026-12-02/)
- [The Bitter Lesson (overview)](https://www.wikiwand.com/en/articles/Bitter_lesson)
