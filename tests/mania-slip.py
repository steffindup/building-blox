# Makes public/mania/bloppitmania-permission-slip.pdf (US Letter, one page). Run: python3 tests/mania-slip.py
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'mania', 'bloppitmania-permission-slip.pdf')
BLUE, GREY, INK = HexColor('#0369BD'), HexColor('#666666'), HexColor('#142022')
title = ParagraphStyle('t', fontName='Helvetica-Bold', fontSize=20, leading=26, alignment=1, textColor=BLUE, spaceAfter=6)
sub = ParagraphStyle('s', fontName='Helvetica', fontSize=9.5, leading=13, alignment=1, textColor=GREY, spaceAfter=10)
h = ParagraphStyle('h', fontName='Helvetica-Bold', fontSize=11.5, leading=15, textColor=INK, spaceBefore=6, spaceAfter=3)
body = ParagraphStyle('b', fontName='Helvetica', fontSize=10, leading=14.5, textColor=INK)
agree = ParagraphStyle('a', fontName='Helvetica-Bold', fontSize=10, leading=14, textColor=INK, spaceBefore=14, spaceAfter=14)
foot = ParagraphStyle('f', fontName='Helvetica', fontSize=8, leading=11, alignment=1, textColor=GREY, spaceBefore=16)

story = [
    Paragraph('Bloppitmania 2027: parent permission slip', title),
    Paragraph("Please return this slip to your child's teacher. The school keeps it; it is not sent to Bloppit.", sub),
    Paragraph('What it is', h),
    Paragraph("Bloppitmania is a free online brick-building competition for US school teams, run by Bloppit LLC through "
              "the game Bloppit: World of Bricks. Your child's school team of up to 10 players builds models step by step "
              "in the game, on the website bloppit.com or in the Bloppit app, at school or at home. There is nothing to "
              "buy to take part or to win. Regionals run from 1 March to 15 April 2027 and the final from 26 April to "
              "14 May 2027.", body),
    Paragraph("What we collect, and what we don't", h),
    Paragraph("Your child plays with a single-use player code from the teacher. Bloppit does not ask for your child's "
              "name, email, photo or age for the competition. The game has no chat, no voice and no way to talk to "
              "strangers. Our server keeps an anonymous Player Unique ID, the team the code belongs to, and the building "
              "scores, plus the technical logs any website keeps. Names typed in the game stay on the device. Team "
              "results may be shown with the school's name, never a child's name.", body),
    Paragraph('Prizes', h),
    Paragraph("Prizes go to the school (for example a class plush, a shirt for each player sent to the school, "
              "certificates and, for the overall winners, an award paid to the school or district). The full official "
              "rules are at bloppit.com/mania.", body),
    Paragraph('Questions', h),
    Paragraph("Ask your child's teacher, or email hello@bloppit.com.", body),
    Paragraph('I give permission for my child to take part in Bloppitmania 2027 as a member of their school team.', agree),
]
line = '_' * 46
rows = [["Child's first name and class", line], ['Parent or guardian name', line], ['Signature', line], ['Date', line]]
t = Table(rows, colWidths=[160, 300], rowHeights=30)
t.setStyle(TableStyle([('FONT', (0, 0), (-1, -1), 'Helvetica', 10), ('TEXTCOLOR', (0, 0), (-1, -1), INK),
                       ('VALIGN', (0, 0), (-1, -1), 'BOTTOM')]))
story += [t, Paragraph('Bloppit LLC, 30 N Gould St Ste 71088, Sheridan, WY 82801 · hello@bloppit.com', foot)]
SimpleDocTemplate(OUT, pagesize=letter, leftMargin=60, rightMargin=60, topMargin=60, bottomMargin=60,
                  title='Bloppitmania 2027: parent permission slip', author='Bloppit LLC').build(story)
print('wrote', os.path.normpath(OUT))
