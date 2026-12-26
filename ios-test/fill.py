import sys
W=dict(START=('להתחיל','Start'),PLAIN=('נייר חלק','Plain paper'),OPENWEEK=('לפתוח את השבוע','Open the week'),NEW=('יומן חדש','New journal'),HELP=('בועיות עזרה','Help bubbles'),OPEN=('לפתוח את היומן','Open the journal'),NEXT=('הבא','Next'),ART=('עמוד יצירה','Creation page'),WEEK=('שבוע','Week'),COLLAGE=("קולאז׳",'Collage'),STICKERS=('מדבקות','Stickers'),WATER=('צבעי מים','Watercolor'),BACK=('המחברת','Journal'),ADDLINE=('הוספת שורה','Add a line'),ADD=('הוספה','Add'),BACKUP=('גיבוי','Backup'),SAVE=('לשמור גיבוי לקובץ','Save a backup file'),SEND=('לשלוח או לשמור במקום אחר','Send or save somewhere else'),SHOPS=('סדנאות','Workshops'),SHOP=('רקע בשכבות','A background in layers'))
t=open(sys.argv[2]).read()
for k,v in W.items(): t=t.replace('@'+k+'@',v[sys.argv[1]!='he'])
print(t)
