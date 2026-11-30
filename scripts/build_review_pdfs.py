from pathlib import Path
import re
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "pdf" / "review-pack"
OUT.mkdir(parents=True, exist_ok=True)
INK = colors.HexColor("#14201c")
BRICK = colors.HexColor("#a2401f")
PAPER = colors.HexColor("#fffdf7")
RULE = colors.HexColor("#d8d2c4")
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="TitleNR", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=23, leading=28, textColor=INK, spaceAfter=8))
styles.add(ParagraphStyle(name="H1NR", parent=styles["Heading1"], fontSize=16, leading=20, textColor=INK, spaceBefore=11, spaceAfter=6, keepWithNext=True))
styles.add(ParagraphStyle(name="H2NR", parent=styles["Heading2"], fontSize=12, leading=15, textColor=BRICK, spaceBefore=9, spaceAfter=4, keepWithNext=True))
styles.add(ParagraphStyle(name="BodyNR", parent=styles["BodyText"], fontSize=9, leading=13, spaceAfter=5, textColor=colors.HexColor("#17211d")))
styles.add(ParagraphStyle(name="SmallNR", parent=styles["BodyText"], fontSize=7.5, leading=10, textColor=colors.HexColor("#33413a")))
styles.add(ParagraphStyle(name="CellNR", parent=styles["BodyText"], fontSize=7.3, leading=9.5, spaceAfter=0))

def esc(s):
    s = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"`(.+?)`", r"<font name='Courier'>\1</font>", s)
    return s

def footer(canvas, doc):
    canvas.saveState()
    w, h = A4
    canvas.setStrokeColor(RULE)
    canvas.line(18*mm, 15*mm, w-18*mm, 15*mm)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(colors.HexColor("#536159"))
    canvas.drawString(18*mm, 10*mm, "NirmaanRate  |  Review draft  |  29 November 2026")
    canvas.drawRightString(w-18*mm, 10*mm, f"{doc.page}")
    canvas.restoreState()

def parse_table(lines):
    rows=[]
    for line in lines:
        cells=[c.strip() for c in line.strip().strip("|").split("|")]
        if all(re.fullmatch(r":?-{3,}:?", c.replace(" ", "")) for c in cells):
            continue
        rows.append([Paragraph(esc(c), styles["CellNR"]) for c in cells])
    if not rows: return None
    n=max(len(r) for r in rows)
    rows=[r+[Paragraph("",styles["CellNR"])]*(n-len(r)) for r in rows]
    widths=[(A4[0]-36*mm)/n]*n
    t=Table(rows, colWidths=widths, repeatRows=1, hAlign="LEFT")
    t.setStyle(TableStyle([
      ("BACKGROUND",(0,0),(-1,0),INK),("TEXTCOLOR",(0,0),(-1,0),colors.white),
      ("BACKGROUND",(0,1),(-1,-1),PAPER),("GRID",(0,0),(-1,-1),0.35,RULE),
      ("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),5),
      ("RIGHTPADDING",(0,0),(-1,-1),5),("TOPPADDING",(0,0),(-1,-1),5),
      ("BOTTOMPADDING",(0,0),(-1,-1),5),
    ]))
    return t

def make_pdf(md_path, pdf_path):
    lines=md_path.read_text(encoding="utf-8").splitlines()
    story=[]; i=0; first=True
    while i<len(lines):
        line=lines[i].strip()
        if not line:
            i+=1; continue
        if line.startswith("| "):
            block=[]
            while i<len(lines) and lines[i].strip().startswith("|"):
                block.append(lines[i]); i+=1
            table=parse_table(block)
            if table: story += [Spacer(1,3), table, Spacer(1,6)]
            continue
        if line.startswith("# "):
            story.append(Paragraph(esc(line[2:]), styles["TitleNR"] if first else styles["H1NR"]))
            first=False
        elif line.startswith("## "):
            story.append(Paragraph(esc(line[3:]), styles["H1NR"]))
        elif line.startswith("### "):
            story.append(Paragraph(esc(line[4:]), styles["H2NR"]))
        elif line.startswith("- ") or re.match(r"\d+\. ", line):
            txt=re.sub(r"^(?:- |\d+\. )", "", line)
            bullet="&#8226; " if line.startswith("-") else "&#8226; "
            story.append(Paragraph(bullet+esc(txt), styles["BodyNR"]))
        elif line.startswith("---"):
            story.append(Spacer(1,5))
        else:
            story.append(Paragraph(esc(line), styles["BodyNR"]))
        i+=1
    doc=SimpleDocTemplate(str(pdf_path), pagesize=A4, rightMargin=18*mm, leftMargin=18*mm, topMargin=17*mm, bottomMargin=21*mm, title=md_path.stem.replace("_"," "), author="NirmaanRate project review")
    doc.build(story, onFirstPage=footer, onLaterPages=footer)

for name in ["01_PRD", "02_FLOW_AND_DESIGN", "03_TECH_DATA_SECURITY_ROADMAP"]:
    make_pdf(ROOT / "docs" / f"{name}.md", OUT / f"{name}.pdf")
