"""Build the downloadable 4th Step worksheet (Excel) in the Near North Rooms style.

All wording is original. Usage: python -I scripts/make_fourth_step.py
Writes: resources/fourth-step-worksheet.xlsx
"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).resolve().parent.parent / "resources" / "fourth-step-worksheet.xlsx"
GOLD, INK, CREAM, LINE = "D9B36C", "0D0B08", "F4EAD4", "C6B38A"
HEAD_FILL = PatternFill("solid", fgColor=INK)
SUB_FILL = PatternFill("solid", fgColor="F3EAD6")
thin = Side(style="thin", color=LINE)
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
WRAP = Alignment(wrap_text=True, vertical="top")
ROWS = 60

AFFECTS = ["Self-esteem", "Pride", "Ambitions", "Security", "Relationships", "Sex life", "Money"]


def title(ws, text, sub):
    ws["A1"] = text
    ws["A1"].font = Font(name="Century Gothic", size=18, bold=True, color=GOLD)
    ws["A1"].fill = HEAD_FILL
    ws["A2"] = sub
    ws["A2"].font = Font(name="Century Gothic", size=10, italic=True, color="5A4A2A")
    ws.row_dimensions[1].height = 30


def table(ws, headers, widths, help_row=None, ticks=()):
    """headers on row 4, optional help text on row 5, then ROWS empty bordered rows."""
    last_col = len(headers)
    for c in range(1, last_col + 1):
        ws.cell(row=1, column=c).fill = HEAD_FILL
    for c, (h, w) in enumerate(zip(headers, widths), start=1):
        cell = ws.cell(row=4, column=c, value=h)
        cell.font = Font(name="Century Gothic", bold=True, color=CREAM, size=10)
        cell.fill = HEAD_FILL
        cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        cell.border = BOX
        ws.column_dimensions[cell.column_letter].width = w
    ws.row_dimensions[4].height = 42
    start = 5
    if help_row:
        for c, h in enumerate(help_row, start=1):
            cell = ws.cell(row=5, column=c, value=h)
            cell.font = Font(name="Calibri", italic=True, size=9, color="6B5B3B")
            cell.fill = SUB_FILL
            cell.alignment = WRAP
            cell.border = BOX
        ws.row_dimensions[5].height = 48
        start = 6
    for r in range(start, start + ROWS):
        ws.row_dimensions[r].height = 36
        for c in range(1, last_col + 1):
            cell = ws.cell(row=r, column=c)
            cell.alignment = WRAP
            cell.border = BOX
    ws.freeze_panes = ws.cell(row=start, column=2)
    if ticks:
        dv = DataValidation(type="list", formula1='"✓"', allow_blank=True)
        dv.error, dv.errorTitle = "Use ✓ or leave it blank.", "Tick box"
        ws.add_data_validation(dv)
        for c in ticks:
            col = ws.cell(row=4, column=c).column_letter
            dv.add(f"{col}{start}:{col}{start + ROWS - 1}")
            for r in range(start, start + ROWS):
                ws.cell(row=r, column=c).alignment = Alignment(horizontal="center", vertical="center")
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = "4:4"


wb = Workbook()

# ── Start here ──────────────────────────────────────────────────────────
ws = wb.active
ws.title = "Start here"
ws.sheet_view.showGridLines = False
ws.column_dimensions["A"].width = 110
lines = [
    ("4th Step Inventory Worksheet", "h1"),
    ("From Near North Rooms · for your own step work · keep it private", "sub"),
    ("", None),
    ("What this is", "h2"),
    ("A place to write a searching and fearless moral inventory, laid out in columns so you can see patterns. "
     "It's one common way to do the 4th Step; your sponsor may suggest another. Work it with them.", "p"),
    ("", None),
    ("How to use it", "h2"),
    ("1. Resentments tab: go DOWN the first column first. List every person, institution or principle you resent. Don't stop to explain.", "p"),
    ("2. Then go across, one row at a time: what happened, which parts of your life it threatened (tick the boxes), and finally your own part.", "p"),
    ("3. Fears tab: list fears the same way, then ask why you have each one and what you have been relying on.", "p"),
    ("4. Relationships tab: look honestly at how you have treated people in close and intimate relationships.", "p"),
    ("5. People I've harmed tab: as names come up, jot them down. This list becomes your 8th Step.", "p"),
    ("", None),
    ("Suggestions", "h2"),
    ("• Pray or take a quiet moment before you start. Write a little every day rather than all at once.", "p"),
    ("• Be thorough, not perfect. Short notes are fine. You'll talk it through with your sponsor in the 5th Step.", "p"),
    ("• The 'my part' columns are the heart of it: not to beat yourself up, but to see what you can change.", "p"),
    ("", None),
    ("Privacy", "h2"),
    ("This file lives only on your device. Store it somewhere private, use a password if you like, and don't email it around.", "p"),
    ("", None),
    ("If you're struggling, call the Chicago AA 24-hour line: (312) 346-1475.", "p"),
]
for i, (t, kind) in enumerate(lines, start=1):
    c = ws.cell(row=i, column=1, value=t)
    c.alignment = Alignment(wrap_text=True, vertical="top")
    if kind == "h1":
        c.font = Font(name="Century Gothic", size=22, bold=True, color=GOLD); c.fill = HEAD_FILL; ws.row_dimensions[i].height = 38
    elif kind == "sub":
        c.font = Font(name="Century Gothic", size=10, italic=True, color=CREAM); c.fill = HEAD_FILL
    elif kind == "h2":
        c.font = Font(name="Century Gothic", size=13, bold=True, color="9C7A3C")
    elif kind == "p":
        c.font = Font(name="Calibri", size=11); ws.row_dimensions[i].height = 30

# ── Resentments ─────────────────────────────────────────────────────────
ws = wb.create_sheet("Resentments")
title(ws, "Resentments", "Column 1 first, all the way down. Then work across each row. Tick (✓) what each resentment threatened.")
headers = ["I'm resentful at", "What happened (the cause)"] + [f"Affects my\n{a}" for a in AFFECTS] + \
          ["My part: where was I selfish?", "Dishonest?", "Self-seeking?", "Afraid?", "What I could do differently"]
widths = [24, 40] + [10] * len(AFFECTS) + [26, 22, 22, 22, 30]
help_row = ["A person, place, institution or idea", "Just the facts, briefly"] + ["✓"] * len(AFFECTS) + \
           ["Where did I put my wants first?", "Where wasn't I honest?", "What was I trying to get?", "What was I afraid of?", "A different response next time"]
table(ws, headers, widths, help_row, ticks=range(3, 3 + len(AFFECTS)))

# ── Fears ───────────────────────────────────────────────────────────────
ws = wb.create_sheet("Fears")
title(ws, "Fears", "List each fear, then look at where it comes from.")
headers = ["I'm afraid of…", "Why do I have this fear?", "What have I been relying on instead of trust?"] + \
          [f"Affects my\n{a}" for a in AFFECTS] + ["What I can do / trust instead"]
widths = [26, 38, 34] + [10] * len(AFFECTS) + [34]
help_row = ["e.g. being alone, losing my job", "Where did it start? What feeds it?", "My own will, money, a person…"] + ["✓"] * len(AFFECTS) + \
           ["An action or attitude to practice"]
table(ws, headers, widths, help_row, ticks=range(4, 4 + len(AFFECTS)))

# ── Relationships ───────────────────────────────────────────────────────
ws = wb.create_sheet("Relationships")
title(ws, "Relationships (sex conduct)", "An honest look at how I have treated others in close and intimate relationships.")
headers = ["Who did I hurt?", "What did I do?", "Where was I selfish?", "Dishonest?", "Inconsiderate?",
           "Did I cause jealousy, suspicion or bitterness?", "What should I have done instead?", "What I want for my relationships going forward"]
widths = [24, 36, 26, 22, 22, 28, 32, 34]
table(ws, headers, widths)

# ── People I've harmed (for Step 8) ─────────────────────────────────────
ws = wb.create_sheet("People I've harmed")
title(ws, "People I've harmed", "Add names as they come up. This becomes your 8th Step list. Talk with your sponsor before making any amends.")
headers = ["Name", "What I did", "Which tab it came from", "Ideas for setting it right (talk with sponsor first)", "Done?"]
widths = [24, 44, 18, 48, 10]
table(ws, headers, widths, ticks=[5])
dv = DataValidation(type="list", formula1='"Resentments,Fears,Relationships,Other"', allow_blank=True)
ws.add_data_validation(dv)
dv.add("C5:C64")

OUT.parent.mkdir(exist_ok=True)
wb.save(OUT)
print("wrote", OUT, OUT.stat().st_size, "bytes")
