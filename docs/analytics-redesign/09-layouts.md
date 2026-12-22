# Phase 5, step 1: four layouts of the main screen

Written 22/12/2026. Low-detail mockups, for a choice. No application code changed.

The mockups are plain HTML in `mockups/` (`a.html`, `b.html`, `c.html`, `d.html`, shared `kit.css` and `kit.js`).
The pictures are in `mockups/shots/` (`node mockups/shot.cjs mockups/shots` makes them again, at 1366×768 and 1024×768).

## What is the same in all four

- The data. All numbers are sample numbers made for the mockups (139 soldiers, 8 rooms, December 2026, today Τρί 22/12/2026). No real data of a unit is in them.
- The colours, the top bar and the side menu of the app (light theme, values of `src/renderer/shared/ui/tokens.css`).
- The parts of the plan (`08-plan.md`): the name of the view, «Στοιχεία ως …», at most three sentences, one table in sections, the row of today marked with the word «σήμερα», the line «Από αύριο: όσα είναι ήδη γραμμένα», and the three ways out (Excel, print, into a form).

The four layouts differ in one thing: where you set the table.

## Layout 1: one bar above the table (`a.html`)

The set-up is one row of buttons that reads as a sentence: «Γραμμές Μέρες · Στήλες 8 από 31 · Φίλτρα κανένα · Ταξινόμηση Μέρα · Περίοδος Δεκέμβριος 2026». Each button opens its panel at the right side and the table stays in view.

Gains
- The table has the full width. At 1366 px all 8 columns show.
- The bar always says how the table is set, also when every panel is closed.
- One place for every setting, so a new clerk learns it once.

Costs
- You see the list of columns only after you press «Στήλες».
- One panel is open at a time. The open panel covers the right third of the table.
- At 1024 px the bar takes two lines and the last column needs a scroll to the right (7 of 8 columns show).

## Layout 2: the set-up always open at the side (`b.html`)

A column at the left of the table holds everything: the view, the row switch «Στρατιώτες / Ομάδες / Χρόνος», the tick list of columns, the filters and the period. You tick a box and the table changes next to it. This is the closest to the field list of an Excel pivot table.

Gains
- Nothing is hidden. You see what you can add without a press.
- A change and its result are on the screen at the same time.

Costs
- The column takes 280 px from the table for always, also on the days you only read.
- At 1024 px only 4 of 8 columns show.
- The tick list holds 31 numbers. About 8 show, so the list has its own scroll.
- The screen looks like a tool, not like a paper.

## Layout 3: views as tabs, set-up on the headings (`c.html`)

The saved views are tabs on top: «Ο μήνας · Θάλαμοι · Υπηρεσίες ανά στρατιώτη · Απουσίες · Επόμενες 14 μέρες · Άλλες 3 · + Νέα προβολή». The summary is one line. Every column heading has a small menu: what the number means, sort, filter, move left or right, hide. A last heading «+ Στήλη» adds a column.

Gains
- One press goes from one view to the next. This fits a person who reads the same views every day.
- The most rows on the screen (17 at 1366×768).
- You set a column where you look at it.

Costs
- The set-up is in many small menus. No one place shows the whole set-up of the table.
- A hidden column comes back only through «+ Στήλη».
- The tabs have room for about 5 names. The other views go under «Άλλες».
- The marks on the headings take width: at 1024 px 6 of 8 columns show.
- The row switch and the filters need a place of their own (not drawn in this mockup).

## Layout 4: comparison page, numbers as rows (`d.html`)

The table is turned. The things you compare are the columns (chips Θ1…Θ8 with «×» and «+ Πρόσθεσε»). Every number is a row, with its meaning in one sentence next to its name. The numbers are in sections that close («Δύναμη · 22/12 · 6 από 6»), with jump links on top. This is the closest to the reference page.

Gains
- Every number sits next to what it means. No press is needed to understand a number.
- To add or to remove a thing is one press on a chip.
- All 8 rooms and the total fit at 1024 px.

Costs
- It is good only for a few things (up to about 10). 139 soldiers or 31 days cannot be columns.
- The page is long. One section fills the screen.
- It cannot be the only layout: lists of people and of days need one of the other three.

## My pick

Layout 1 as the frame, with the shape of Layout 4 behind the button «Γραμμές ⇄ Στήλες».

- You said the customisability is the point and tables come first. Layout 1 gives the table the most room and keeps the whole set-up readable in one line.
- A list of soldiers or days stays as rows. A comparison of a few rooms, ΕΣΣΟ or offices turns into the shape of Layout 4, where each number has its meaning beside it.
- Two things of Layout 3 can go into Layout 1 at no cost: the sort on a press of a heading, and «Τι σημαίνει» from the heading.

## Checks

- Design Slop Cop on the four served mockups and on the two open states: 0 of 14 patterns each.
- Pictures taken with the Chromium of the container at 1366×768 and 1024×768. Nothing was tested on Windows 7.
- These are layouts, not final screens. The panels «Γραμμές», «Φίλτρα», «Περίοδος», the saved view, «Τι σημαίνει», «Ποιοι είναι» and the empty, loading and error states come in step 2, for the layout you choose.
