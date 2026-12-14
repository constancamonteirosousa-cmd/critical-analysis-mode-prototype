# Critical Analysis Mode — Prototype

An interactive AI workspace prototype designed to make source verification, claim grounding, and critical analysis transparent and auditable. Built as a UX/UI & Frontend portfolio case study.

🔗 **Live Demo:** [critical-analysis-mode-prototype.vercel.app](https://critical-analysis-mode-prototype.vercel.app/)

---

## Overview & UX Goals

Standard AI interfaces often present synthesized answers without clear visibility into source reliability or claim verification. **Critical Analysis Mode** introduces a structured workspace that helps users inspect, audit, and validate information:

- **Source Grounding & Audit Metrics:** Real-time visibility into how many claims are grounded per source (`auditMetrics`), reducing hallucination risk and building user trust.
- **Interactive Control Panel:** Dedicated controls (`control-panel`) to toggle analysis depth, inspect reasoning steps, and filter evidence.
- **Structured Workspace Layout:** Clean separation between synthesis output, source inspection, and telemetry feedback.

---

## Tech Stack

- **Next.js** & **React**
- **TypeScript**
- **Tailwind CSS**

---

## Running Locally

```bash
npm install
npm run dev
