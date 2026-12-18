# Makes public/mania/bloppitmania-permission-slip.pdf (US Letter, two pages: letter, then the form).
# The words match the Claude Doc "Bloppitmania: parent permission slip" (version 2, December 2026).
# Run: python3 tests/mania-slip.py
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'mania', 'bloppitmania-permission-slip.pdf')
VERSION = 'Bloppitmania 2027 parent permission, version 2, December 2026'
BLUE, GREY, INK = HexColor('#0369BD'), HexColor('#666666'), HexColor('#142022')
title = ParagraphStyle('t', fontName='Helvetica-Bold', fontSize=18, leading=23, alignment=1, textColor=BLUE, spaceAfter=4)
sub = ParagraphStyle('s', fontName='Helvetica', fontSize=9, leading=12, alignment=1, textColor=GREY, spaceAfter=10)
body = ParagraphStyle('b', fontName='Helvetica', fontSize=9.6, leading=13.4, textColor=INK, spaceAfter=6)
foot = ParagraphStyle('f', fontName='Helvetica', fontSize=7.5, leading=10, alignment=1, textColor=GREY, spaceBefore=10)
line = '_' * 46

def P(t, s=body):
    return Paragraph(t, s)

def fields(rows):
    t = Table([[a, line] for a in rows], colWidths=[170, 310], rowHeights=30)
    t.setStyle(TableStyle([('FONT', (0, 0), (-1, -1), 'Helvetica', 10), ('TEXTCOLOR', (0, 0), (-1, -1), INK),
                           ('VALIGN', (0, 0), (-1, -1), 'BOTTOM')]))
    return t

address = 'Bloppit LLC, 30 N Gould St # 71088, Sheridan, WY 82801, USA · hello@bloppit.com · ' + VERSION
story = [
    P('Bloppitmania 2027: letter to parents and guardians', title),
    P("From your child's teacher. Please read it, then sign and return the form on page 2.", sub),
    fields(['School', 'From (team lead)', 'Contact (email or phone)']),
    Spacer(1, 10),
    P('Dear parent or guardian,'),
    P("Your child has been invited to join their school's team in <b>Bloppitmania 2027</b>, the free online "
      "brick-building competition for US school teams. It is played in Bloppit: World of Bricks, an online "
      "brick-building game, on the website bloppit.com or in the Bloppit app."),
    P("<b>What it is.</b> Teams of 10 students build the same brick models step by step in the game. Teams are "
      "scored on how cleanly they build, with no luck involved; building time is used only to break exact ties. "
      "The top teams in each state go to a national final."),
    P("<b>When.</b> The regional round runs from 1 March to 15 April 2027 and the final from 26 April to 14 May "
      "2027. Your child can play at school, and at home if you wish."),
    P("<b>Cost.</b> Taking part is free. Your child receives a player code that gives free access to everything "
      "the competition needs. You do not need to buy anything. (Bloppit itself is free for 7 days and then offers "
      "an optional one-time $4.99 unlock of the full game; it gives no advantage in the competition, and "
      "Bloppitmania information is never used to promote it.)"),
    P("<b>What Bloppit collects about your child.</b> Your child plays without an account and does not give a "
      "name, email address, photo or birthday. The game gives your child's code a random player ID and records, "
      "for each competition model: the score, which bricks needed help or another try, the total building time, "
      "and a short-term step-by-step record of the build used to check scores. Bloppit's servers also see the "
      "device's IP address. Only the school can tell which child has which code. Names typed in the game stay on "
      "the device. There is no chat, no voice and no way for players to contact each other."),
    P("<b>How it is used and kept.</b> Bloppit LLC uses this information only to run the competition: scoring, "
      "checking results, preventing cheating and delivering prizes to the school. It is never sold, never used "
      "for advertising or to market the game, and never combined with other Bloppit records. It is stored in the "
      "United States by Bloppit's hosting providers, and Bloppit LLC is run from Bermuda by its founder. Your "
      "child's step-by-step build records are deleted by about 27 June 2027, and their player ID and scores by "
      "about 26 August 2027."),
    P("<b>What is published.</b> Only the school's name, city, state and team results. Never your child's name, "
      "photo or individual score."),
    P("<b>Your rights.</b> You can ask to see, correct or delete your child's information, or withdraw your "
      "permission at any time, through the teacher or by emailing hello@bloppit.com. Withdrawing deletes your "
      "child's competition records. The full Bloppitmania privacy notice is at bloppit.com/mania/privacy."),
    P("<b>Prizes.</b> State-winning teams receive a Bloppit shirt for each player and a plush for the class. The "
      "overall winning school receives a trophy and a $5,000 award, and each player on that team receives a "
      "plush, a medal and a certificate. All prizes are sent to the school. The official rules are at "
      "bloppit.com/mania."),
    P(address, foot),
    PageBreak(),
    P('Bloppitmania 2027: parent permission form', title),
    P("Please return this form to your child's teacher. The school keeps it; it is not sent to Bloppit.", sub),
    fields(['School', 'Return by (date)']),
    Spacer(1, 14),
    P("I am the parent or legal guardian of the child named below. I give permission for my child to take part in "
      "Bloppitmania 2027 as a member of their school's team, and for Bloppit LLC to collect and use the "
      "information described in the letter for the competition, stored in the United States and managed from "
      "Bermuda. I understand I can withdraw this permission at any time."),
    Spacer(1, 10),
    fields(["Student's first name", 'Grade', "Parent or guardian's name", 'Signature', 'Date']),
    P(address, foot),
]
SimpleDocTemplate(OUT, pagesize=letter, leftMargin=60, rightMargin=60, topMargin=50, bottomMargin=45,
                  title='Bloppitmania 2027: parent permission', author='Bloppit LLC').build(story)
print('wrote', os.path.normpath(OUT))
