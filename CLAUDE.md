# Focus Anchor — Product Spec

## What This Is

Focus Anchor is a desktop-first productivity app designed specifically for people with ADHD. It is **not** a to-do list. It is a focus anchor — a persistent, calm presence on your desktop that answers one question at all times: *"What should I be doing right now?"*

The app stays open in a narrow window or sidebar while the user works. When they get distracted, they glance over and it pulls them back.

---

## Core Design Principles

1. **Simplicity above all.** The main screen should have almost nothing on it. Every element must earn its place.
2. **No guilt, ever.** The app never shows incomplete tasks, streaks, stats, or failure records. It only celebrates what was done.
3. **Reduce decisions.** Smart defaults everywhere. One-tap actions. No configuration screens.
4. **Respect attention.** Nothing competes for the user's focus. No notifications, no badges, no gamification, no animations that demand attention.
5. **Calm persistence.** The app is designed to be left open all day. It should feel like a quiet companion, not another demanding screen.

---

## Tech Stack

- **Progressive Web App (PWA)** — installable from the browser as a standalone desktop window
- **React + TypeScript** — component-based UI, strong AI coding tool support
- **Local storage / IndexedDB** — all data stays on the user's device, no accounts or cloud sync required
- **No backend** — this is a fully client-side app

---

## Screen: Morning Ritual (Daily Setup)

This screen appears when the app is opened on a new day.

### Layout
- **Date** displayed prominently at the top (e.g., "Saturday, February 7")
- **Carried-over tasks** — any tasks pushed from the previous day are pre-loaded and visible, clearly labeled as carried over
- **Input field** — a simple text box where the user types a new task and hits Enter to add it
- **Priority list** — all tasks (carried over + newly added) appear in a vertical list, draggable to reorder
- **Hard cap of 5 tasks.** The UI should not allow more than 5 priorities. Once 5 exist, the input field is disabled or hidden with a gentle message like "That's enough for today"
- **"Start my day" button** — confirms the order and transitions to the Focus screen

### Behavior
- If there are no carried-over tasks, the screen is just the date + input field
- The user can delete carried-over tasks they no longer want
- Drag-and-drop reordering should feel smooth and responsive
- Minimal visual design — no icons, no colors for priority levels, just clean text

---

## Screen: Focus (Main Screen)

This is where the user spends their entire day. It must be visually calm and work well at a **narrow window width** (think 300–400px wide, tall and slim like a sidebar panel).

### Layout
- **Date** at the top, small
- **Active task** — the current task displayed large and prominent. This is the anchor. The typography should be readable at a glance from the corner of your eye — not something you have to lean in and read. Think 24–32px font, bold, high contrast
- **Remaining tasks** — shown below the active task but visually receded (smaller font, lower contrast, muted). They are visible but not competing for attention
- **Parking lot** — an always-visible text input at the very bottom of the screen. The user can type a thought, hit Enter, and it's captured instantly. No modal, no separate screen. The captured items appear in a small, scrollable list below the input. This is for "oh I need to..." moments that hit mid-focus
- **No sidebar, no menu, no navigation.** Everything lives on this one screen

### Task Interactions
- **Tap/click a task** to make it the active (focused) task
- **Mark complete** — a simple action (checkbox, swipe, or button) on the active task. When completed:
  - A subtle, satisfying completion moment — not flashy. A smooth checkmark animation, a gentle fade, something that feels *good* without being loud
  - The next task in the list smoothly becomes the new active task
  - A small, non-blocking "nice work — take 5?" message appears below the new active task. It's skippable with one tap or just fades after a few seconds. It should **never** interrupt flow or block the next task
- **Push to tomorrow** — one-tap action on any task. Defaults to pushing to tomorrow. Optional: long-press or secondary action to pick a specific future date, but the default should always be tomorrow
- **Reorder** — drag-and-drop remains available on the remaining tasks

### Visual Design
- Background: clean, light or dark depending on system preference. No colors, no gradients
- The active task should feel like a sign on your desk — large, clear, unmissable
- Remaining tasks should feel present but quiet
- The parking lot should feel like a scratch pad — informal, low-pressure
- The overall aesthetic should be something you'd leave open all day without it bothering you

---

## Screen: History (Completion Log)

Accessible from a small, unobtrusive link or icon on the Focus screen (e.g., a small calendar icon or "history" text link in the top corner). This is **not** a prominent feature.

### Layout
- A scrollable list of past days
- Each day shows the **date** and **completed tasks only**
- **Never show incomplete or pushed tasks.** This is a record of accomplishment, not a guilt trail
- Clean, minimal design — just dates and task names
- A way to navigate back to today's Focus screen

### Behavior
- Days with no completed tasks simply don't appear, or show the date with a neutral state (not "0 tasks completed" or anything that implies failure)
- No stats, no streaks, no charts, no summaries. Just a quiet record

---

## Feature: Parking Lot

The parking lot deserves its own section because it's critical to the ADHD experience.

### Purpose
When you're focused on a task and a random thought intrudes ("oh I need to call the dentist", "remember to buy batteries"), you need somewhere to dump it *immediately* without context-switching. The parking lot is that place.

### Behavior
- Always visible at the bottom of the Focus screen
- Single text input — type, hit Enter, done. Back to work in under 3 seconds
- Captured items appear in a small scrollable list
- Items can be deleted or converted to a priority task (which adds them to the task list if there's room under the cap of 5)
- Parking lot items are per-day but persist until the user clears them
- No timestamps, no categories, no metadata. Just text

---

## Feature: Push to Tomorrow / Future Date

### Behavior
- Available on any task (active or remaining) from the Focus screen
- Default action: push to tomorrow (one tap)
- Optional secondary action: pick a specific date from a minimal date picker
- Pushed tasks appear as carried-over items in the Morning Ritual screen on the target date
- A pushed task is immediately removed from today's list
- If pushing the active task, the next task smoothly becomes active

---

## What Is Deliberately NOT in This App

This list is as important as the feature list:

- ❌ No user accounts or sign-up
- ❌ No cloud sync
- ❌ No streaks or streak counters
- ❌ No stats dashboard or analytics
- ❌ No badges or achievements
- ❌ No gamification of any kind
- ❌ No integrations with other apps
- ❌ No notifications or reminders
- ❌ No time tracking or time estimates
- ❌ No tags, labels, categories, or colors
- ❌ No settings page (or an extremely minimal one — e.g., light/dark mode only)
- ❌ No social features
- ❌ No onboarding flow longer than one screen
- ❌ No record of incomplete or failed tasks anywhere in the app

---

## Data Model (Simple)

```
Task {
  id: string
  text: string
  createdDate: date
  completedDate: date | null
  scheduledDate: date
  sortOrder: number
  isActive: boolean
}

ParkingLotItem {
  id: string
  text: string
  createdDate: date
}
```

All data stored locally in IndexedDB. No server, no API.

---

## Window Behavior (PWA)

- Should be installable as a standalone window from Chrome/Edge
- Ideal default window size: ~350px wide, ~700px tall
- Should work well when resized narrower or wider
- Respects system light/dark mode preference
- Manifest should set `"display": "standalone"` for a clean, chromeless window

---

## Typography & Visual Guidelines

- **Font:** System font stack (San Francisco on Mac, Segoe UI on Windows) — fast, native feel
- **Active task:** 24–32px, bold, high contrast
- **Remaining tasks:** 14–16px, regular weight, reduced opacity or muted color
- **Parking lot:** 13–14px, monospace or slightly different style to feel like a scratchpad
- **Spacing:** Generous whitespace. Let the content breathe
- **Colors:** Near-monochrome. One subtle accent color at most (for the completion animation or the "take 5?" prompt)
- **No icons except where absolutely necessary** (e.g., a small drag handle, a checkmark)

---

## Build Sequence (Suggested Order)

1. **Basic task list** — add tasks, display them, cap at 5
2. **Drag-and-drop reordering**
3. **Active task focus view** — large active task, receded remaining tasks
4. **Mark complete** — with subtle animation and "take 5?" prompt
5. **Push to tomorrow** — one-tap default
6. **Morning Ritual screen** — carried-over tasks + new task input + "Start my day"
7. **Parking lot** — always-visible capture input
8. **History view** — completed tasks only, by date
9. **PWA setup** — manifest, service worker, installability
10. **Light/dark mode** — system preference detection
11. **Polish** — transitions, typography fine-tuning, narrow-width testing
