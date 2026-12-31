#!/usr/bin/env python3
"""Builds the hand-drawn style geography posters and their notes chapter.
Edit the data below and run:  python3 tools/make_geography_posters.py"""
import json, math, os, random, re
from html import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data/diagrams/geography')
W = 600
FONT = "'Comic Neue','Comic Sans MS','Segoe Print',Verdana,sans-serif"
INK = '#1e293b'
PALETTE = [('#db2777', '#fce7f3'), ('#ea580c', '#ffedd5'), ('#2563eb', '#dbeafe'), ('#16a34a', '#dcfce7'),
           ('#7c3aed', '#ede9fe'), ('#0891b2', '#cffafe'), ('#ca8a04', '#fef9c3'), ('#dc2626', '#fee2e2')]

# ---------- drawing helpers ----------
def sketch(x, y, w, h, stroke, fill, rnd, sw=2.5):
    j = lambda: rnd.uniform(-3, 3)
    d = (f'M{x+10+j():.1f},{y+j():.1f} Q{x+w/2+j():.1f},{y+j():.1f} {x+w-10+j():.1f},{y+j():.1f} '
         f'Q{x+w+j():.1f},{y+j():.1f} {x+w+j():.1f},{y+12:.1f} Q{x+w+j():.1f},{y+h/2:.1f} {x+w+j():.1f},{y+h-12:.1f} '
         f'Q{x+w+j():.1f},{y+h+j():.1f} {x+w-10:.1f},{y+h+j():.1f} Q{x+w/2+j():.1f},{y+h+j():.1f} {x+10:.1f},{y+h+j():.1f} '
         f'Q{x+j():.1f},{y+h+j():.1f} {x+j():.1f},{y+h-12:.1f} Q{x+j():.1f},{y+h/2:.1f} {x+j():.1f},{y+12:.1f} Q{x+j():.1f},{y+j():.1f} {x+10:.1f},{y:.1f} Z')
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>'

def text(x, y, s, size=18, color=INK, weight=400, anchor='start'):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}">{escape(s)}</text>'

def wrap(s, width):
    lines, cur = [], ''
    for word in s.split():
        if cur and len(cur) + len(word) + 1 > width:
            lines.append(cur); cur = word
        else:
            cur = (cur + ' ' + word).strip()
    return lines + [cur]

def banner(title, subtitle, color, rnd):
    fill = dict(PALETTE)[color]
    return (sketch(30, 14, 540, 78, color, fill, rnd, 3.5) + text(300, 52, title, 32, color, 700, 'middle')
            + text(300, 78, subtitle, 17, INK, 400, 'middle'))

def card(y, head, rows, color, rnd, numbered=None):
    """rows = [(bold, rest)]. Returns svg and the new y."""
    fill = dict(PALETTE)[color]
    body, cy = [], y + 58
    for i, (bold, rest) in enumerate(rows):
        if numbered is not None:
            n = numbered + i
            body.append(f'<circle cx="34" cy="{cy-6}" r="12" fill="{color}"/>' + text(34, cy-1, str(n), 13, '#fff', 700, 'middle'))
        else:
            body.append(f'<circle cx="32" cy="{cy-6}" r="5" fill="{color}"/>')
        lines = wrap(bold + ('  –  ' + rest if rest else ''), 52)
        for k, line in enumerate(lines):
            if k == 0 and line.startswith(bold):
                body.append(f'<text x="54" y="{cy}" font-size="18" fill="{INK}"><tspan font-weight="700">{escape(bold)}</tspan>{escape(line[len(bold):])}</text>')
            else:
                body.append(text(54, cy, line, 18))
            cy += 23
        cy += 6
    h = cy - y - 8
    svg = sketch(12, y, 576, h, color, '#ffffff', rnd) + sketch(26, y + 9, max(200, len(head) * 12 + 30), 30, color, fill, rnd, 2)
    svg += text(40, y + 31, head, 19, color, 700) + ''.join(body)
    return svg, y + h + 16

def save(name, parts, height):
    paper = ''.join(f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="#dbeafe" stroke-width="1"/>' for y in range(30, int(height), 30))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {int(height)}" width="{W}" height="{int(height)}" font-family="{FONT}">'
           f'<rect width="{W}" height="{int(height)}" fill="#fffdf5"/>{paper}{"".join(parts)}</svg>')
    open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(svg)
    return int(height)

# ---------- India map (outline: simplemaps.com, free licence) ----------
_src = open(os.path.join(ROOT, 'data/maps/india.svg'), encoding='utf-8').read()
INDIA = re.sub(r'<\?xml.*?\?>|<!--.*?-->|<!DOCTYPE.*?>', '', _src, flags=re.S)
INDIA = re.sub(r'^\s*<svg[^>]*>|</svg>\s*$', '', INDIA.strip())
# (lon, lat) -> map units, fitted on pins already used in the geography notes
_REF = [(72.78, 24.65, 227.4, 435.6), (77.06, 10.17, 344.4, 868.7), (95.33, 28.07, 843.7, 333.4),
        (77.58, 34.15, 358.6, 151.2), (95.62, 27.39, 851.6, 353.7), (72.83, 18.97, 230.1, 602.2)]
def _fit(xs, ys):
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    a = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    return a, my - a * mx
AX = _fit([r[0] for r in _REF], [r[2] for r in _REF])
AY = _fit([r[1] for r in _REF], [r[3] for r in _REF])

def india_map(points, y0, rnd):
    """points = [(lat, lon, colour)]; numbered markers, nudged apart so none overlap."""
    s = 0.56
    ox, oy = 20, y0 + 8
    true = [(ox + (AX[0]*lon + AX[1]) * s, oy + (AY[0]*lat + AY[1]) * s) for lat, lon, _ in points]
    pos = [list(p) for p in true]
    for _ in range(300):
        for i in range(len(pos)):
            for j in range(i + 1, len(pos)):
                dx, dy = pos[j][0] - pos[i][0], pos[j][1] - pos[i][1]
                d = math.hypot(dx, dy) or 0.1
                if d < 24:
                    push = (24 - d) / 2
                    ux, uy = (dx / d, dy / d) if d > 0.1 else (1, 0)
                    pos[i][0] -= ux * push; pos[i][1] -= uy * push
                    pos[j][0] += ux * push; pos[j][1] += uy * push
    out = [sketch(12, y0, 576, 560 * 1 + 16, '#94a3b8', '#f0f9ff', rnd), f'<g transform="translate({ox},{oy}) scale({s})" fill="#d9f99d" stroke="#4d7c0f" stroke-width="1.2" stroke-linejoin="round">{INDIA}</g>']
    for i, ((px, py), (tx, ty)) in enumerate(zip(pos, true)):
        col = points[i][2]
        if math.hypot(px - tx, py - ty) > 5:
            out.append(f'<line x1="{tx:.1f}" y1="{ty:.1f}" x2="{px:.1f}" y2="{py:.1f}" stroke="{col}" stroke-width="1.5"/><circle cx="{tx:.1f}" cy="{ty:.1f}" r="3" fill="{col}"/>')
        out.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="11.5" fill="{col}" stroke="#fff" stroke-width="2"/>' + text(px, py + 4.5, str(i + 1), 12.5, '#fff', 700, 'middle'))
    return ''.join(out), y0 + 576 + 16

def map_poster(name, title, subtitle, color, groups, facts):
    """groups = [(heading, colour, [(name, note, lat, lon)])]"""
    rnd = random.Random(name)
    points = [(lat, lon, col) for _, col, items in groups for _, _, lat, lon in items]
    m, y = india_map(points, 106, rnd)
    parts, n = [banner(title, subtitle, color, rnd), m], 1
    for head, col, items in groups:
        svg, y = card(y, head, [(a, b) for a, b, _, _ in items], col, rnd, numbered=n)
        parts.append(svg); n += len(items)
    svg, y = card(y, '⭐ Exam facts', [(f, '') for f in facts], '#ca8a04', rnd)
    return save(name, parts + [svg], y)

PINK, ORANGE, BLUE, GREEN, VIOLET, CYAN, GOLD, RED = [c for c, _ in PALETTE]

# ---------- posters ----------
def lakes():
    return map_poster('lakes', 'Lakes of India', 'Colour shows the type of lake', BLUE, [
        ('Freshwater', BLUE, [('Wular', 'J&K, largest freshwater lake of India', 34.36, 74.56), ('Dal', 'Srinagar, houseboats', 34.11, 74.87),
            ('Nainital', 'Uttarakhand', 29.39, 79.45), ('Bhojtal', 'Bhopal, Madhya Pradesh', 23.25, 77.34), ('Kolleru', 'Andhra Pradesh, between Krishna and Godavari', 16.65, 81.2),
            ('Loktak', 'Manipur, floating phumdis, Keibul Lamjao park', 24.55, 93.8), ('Sasthamkotta', 'Kerala, its largest freshwater lake', 9.04, 76.63)]),
        ('Salt water, brackish and lagoons', ORANGE, [('Pangong Tso', 'Ladakh to Tibet, salt water', 33.75, 78.65), ('Tso Moriri', 'Ladakh, high altitude', 32.9, 78.32),
            ('Sambhar', 'Rajasthan, largest inland salt lake', 26.93, 75.07), ('Chilika', 'Odisha, largest brackish water lagoon', 19.72, 85.32),
            ('Pulicat', 'Andhra Pradesh and Tamil Nadu, Sriharikota', 13.6, 80.2), ('Vembanad', 'Kerala, longest lake in India', 9.6, 76.4)]),
        ('Special and man-made', VIOLET, [('Lonar', 'Maharashtra, meteorite crater lake', 19.98, 76.51), ('Govind Sagar', 'Himachal, Bhakra dam reservoir', 31.42, 76.55),
            ('Dhebar (Jaisamand)', 'Rajasthan, old artificial lake', 24.27, 73.96), ('Hussain Sagar', 'Hyderabad, built 16th century', 17.42, 78.47),
            ('Gurudongmar', 'Sikkim, glacial high altitude lake', 28.02, 88.71)])],
        ['Largest freshwater: Wular. Largest brackish: Chilika.', 'Chilika and Keoladeo were the first Ramsar sites of India (1981).'])

def passes():
    return map_poster('mountain-passes', 'Mountain Passes', 'North to south: what each one connects', VIOLET, [
        ('Ladakh and J&K', BLUE, [('Karakoram Pass', 'Ladakh to China', 35.51, 77.82), ('Khardung La', 'Leh to Nubra valley', 34.28, 77.6),
            ('Zoji La', 'Srinagar to Leh', 34.28, 75.47), ('Banihal', 'Jammu to Srinagar', 33.45, 75.2)]),
        ('Himachal and Uttarakhand', GREEN, [('Bara-lacha La', 'Lahaul to Ladakh', 32.76, 77.42), ('Rohtang', 'Kullu to Lahaul-Spiti', 32.37, 77.25),
            ('Shipki La', 'Himachal to Tibet, Satluj enters here', 31.82, 78.75), ('Mana', 'Uttarakhand to Tibet, near Badrinath', 31.06, 79.42),
            ('Niti', 'Uttarakhand to Tibet', 30.96, 79.85), ('Lipulekh', 'Kailash Mansarovar route', 30.23, 81.03)]),
        ('North East', PINK, [('Nathu La', 'Sikkim to Tibet, trade route', 27.39, 88.83), ('Jelep La', 'Sikkim to Chumbi valley', 27.37, 88.87),
            ('Bom Di La', 'Arunachal, towards Tawang', 27.26, 92.42), ('Diphu', 'Arunachal, India-China-Myanmar junction', 28.15, 97.33),
            ('Pangsau', 'Arunachal to Myanmar', 27.25, 96.15)]),
        ('Western Ghats', ORANGE, [('Thal Ghat', 'Mumbai to Nashik', 19.72, 73.48), ('Bhor Ghat', 'Mumbai to Pune', 18.77, 73.35),
            ('Palghat gap', 'Kerala to Tamil Nadu', 10.77, 76.65), ('Shencottah gap', 'Kollam to Sengottai', 8.97, 77.25)])],
        ['La means a pass in Tibetan and Ladakhi.', 'Palghat is the widest gap in the Western Ghats.'])

def waterfalls():
    rnd = random.Random('waterfalls')
    h = map_poster('waterfalls', 'Waterfalls of India', 'Fall, river and state', CYAN, [
        ('South and West', BLUE, [('Kunchikal', 'Varahi river, Karnataka', 13.67, 74.99), ('Jog (Gersoppa)', 'Sharavati, Karnataka', 14.23, 74.81),
            ('Shivanasamudra', 'Kaveri, Karnataka', 12.29, 77.17), ('Hogenakkal', 'Kaveri, Tamil Nadu', 12.12, 77.77),
            ('Athirappilly', 'Chalakudy river, Kerala', 10.29, 76.57), ('Dudhsagar', 'Mandovi, Goa', 15.31, 74.31),
            ('Vajrai', 'Urmodi, Maharashtra', 17.67, 73.83)]),
        ('Central and East', GREEN, [('Dhuandhar', 'Narmada, Jabalpur', 23.12, 79.81), ('Kapildhara', 'Narmada, Amarkantak', 22.68, 81.72),
            ('Chitrakote', 'Indravati, Chhattisgarh, widest fall', 19.21, 81.7), ('Hundru', 'Subarnarekha, Jharkhand', 23.45, 85.65),
            ('Barehipani', 'Budhabalanga, Similipal, Odisha', 21.93, 86.38)]),
        ('Meghalaya', PINK, [('Nohkalikai', 'Cherrapunji, highest plunge fall', 25.28, 91.69), ('Nohsngithiang', 'Seven Sisters falls, Mawsmai', 25.24, 91.73)])],
        ['Approx. heights: Kunchikal 455 m, Barehipani 399 m, Nohkalikai 340 m, Jog 253 m.', 'Chitrakote is called the Niagara of India.'])
    return h

def dams():
    return map_poster('dams-projects', 'Dams and River Projects', 'Dam, river and state', GREEN, [
        ('North', BLUE, [('Bhakra', 'Satluj, Himachal, Govind Sagar', 31.41, 76.43), ('Pong', 'Beas, Himachal', 31.97, 75.95),
            ('Tehri', 'Bhagirathi, Uttarakhand, highest dam', 30.38, 78.48), ('Rihand', 'Rihand (Son), UP, G.B. Pant Sagar', 24.2, 83.0)]),
        ('West and Central', ORANGE, [('Rana Pratap Sagar', 'Chambal, Rajasthan', 24.92, 75.58), ('Gandhi Sagar', 'Chambal, Madhya Pradesh', 24.7, 75.55),
            ('Indira Sagar', 'Narmada, MP, largest reservoir by capacity', 22.28, 76.47), ('Sardar Sarovar', 'Narmada, Gujarat', 21.83, 73.75),
            ('Jayakwadi', 'Godavari, Maharashtra', 19.49, 75.37), ('Koyna', 'Koyna, Maharashtra', 17.4, 73.75)]),
        ('East', VIOLET, [('Hirakud', 'Mahanadi, Odisha, longest dam', 21.53, 83.87), ('Maithon', 'Barakar, Jharkhand (DVC)', 23.78, 86.81),
            ('Farakka Barrage', 'Ganga, West Bengal', 24.8, 87.92)]),
        ('South', PINK, [('Nagarjuna Sagar', 'Krishna, Telangana and AP', 16.57, 79.31), ('Srisailam', 'Krishna, Telangana and AP', 16.09, 78.9),
            ('Almatti', 'Krishna, Karnataka', 16.33, 75.89), ('Tungabhadra', 'Tungabhadra, Karnataka', 15.26, 76.34),
            ('Krishna Raja Sagar', 'Kaveri, Karnataka', 12.42, 76.57), ('Mettur', 'Kaveri, Tamil Nadu', 11.8, 77.8),
            ('Idukki', 'Periyar, Kerala, arch dam', 9.84, 76.97)])],
        ['DVC (1948) was the first multipurpose river valley project.', 'Indira Gandhi Canal starts from Harike barrage, where Beas meets Satluj.'])

def parks():
    return map_poster('national-parks', 'National Parks', 'Park and what it is famous for', GREEN, [
        ('North', BLUE, [('Hemis', 'Ladakh, snow leopard, largest park', 33.98, 77.45), ('Dachigam', 'J&K, hangul', 34.15, 75.0),
            ('Great Himalayan', 'Himachal, UNESCO site', 31.75, 77.5), ('Jim Corbett', 'Uttarakhand, first park (1936)', 29.53, 78.77),
            ('Valley of Flowers', 'Uttarakhand, alpine flowers', 30.73, 79.6), ('Dudhwa', 'UP, swamp deer', 28.5, 80.65)]),
        ('West and Central', ORANGE, [('Desert', 'Rajasthan, great Indian bustard', 26.6, 70.6), ('Keoladeo', 'Rajasthan, birds', 27.17, 77.52),
            ('Ranthambore', 'Rajasthan, tiger', 26.02, 76.5), ('Gir', 'Gujarat, Asiatic lion', 21.12, 70.82),
            ('Kuno', 'MP, cheetah', 25.6, 77.2), ('Kanha', 'MP, hard ground barasingha', 22.33, 80.62), ('Tadoba', 'Maharashtra, tiger', 20.25, 79.35)]),
        ('East and North East', PINK, [('Kaziranga', 'Assam, one-horned rhino', 26.58, 93.17), ('Manas', 'Assam, golden langur', 26.7, 91.0),
            ('Keibul Lamjao', 'Manipur, sangai deer, floating park', 24.48, 93.83), ('Namdapha', 'Arunachal, four big cats', 27.5, 96.4),
            ('Sundarbans', 'West Bengal, tiger in mangroves', 21.95, 88.9), ('Bhitarkanika', 'Odisha, saltwater crocodile', 20.7, 86.9)]),
        ('South and Islands', VIOLET, [('Bandipur', 'Karnataka, tiger and elephant', 11.67, 76.63), ('Silent Valley', 'Kerala, lion-tailed macaque', 11.13, 76.43),
            ('Periyar', 'Kerala, elephant', 9.47, 77.15), ('Gulf of Mannar', 'Tamil Nadu, marine, dugong', 9.13, 79.0),
            ('Campbell Bay', 'Great Nicobar, islands forest', 7.0, 93.9)])],
        ['India has 106 national parks (some lists say 107).', 'Project Tiger began at Jim Corbett in 1973.'])

def biosphere():
    u = ' (UNESCO)'
    h = map_poster('biosphere-reserves', 'Biosphere Reserves', '18 in India, 13 in the UNESCO network', ORANGE, [
        ('Himalaya and Kutch', BLUE, [('Cold Desert', 'Himachal, 2009' + u, 32.3, 78.0), ('Nanda Devi', 'Uttarakhand, 1988' + u, 30.4, 79.8),
            ('Khangchendzonga', 'Sikkim, 2000' + u, 27.7, 88.3), ('Kachchh', 'Gujarat, 2008, largest', 23.8, 70.3)]),
        ('North East', PINK, [('Manas', 'Assam, 1989', 26.7, 91.0), ('Dibru-Saikhowa', 'Assam, 1997, smallest', 27.65, 95.35),
            ('Dehang-Dibang', 'Arunachal, 1998', 28.7, 95.0), ('Nokrek', 'Meghalaya, 1988' + u, 25.45, 90.3)]),
        ('Central and East', GREEN, [('Panna', 'MP, 2011' + u, 24.7, 80.0), ('Pachmarhi', 'MP, 1999' + u, 22.47, 78.43),
            ('Achanakmar-Amarkantak', 'Chhattisgarh and MP, 2005' + u, 22.6, 81.75), ('Similipal', 'Odisha, 1994' + u, 21.85, 86.35),
            ('Sundarbans', 'West Bengal, 1989' + u, 21.9, 88.9)]),
        ('South and Islands', VIOLET, [('Seshachalam', 'Andhra Pradesh, 2010', 13.7, 79.3), ('Nilgiri', 'TN, Kerala, Karnataka, 1986, first' + u, 11.5, 76.6),
            ('Agasthyamalai', 'Kerala and TN, 2001' + u, 8.65, 77.2), ('Gulf of Mannar', 'Tamil Nadu, 1989' + u, 9.1, 79.0),
            ('Great Nicobar', 'A&N Islands, 1989' + u, 7.0, 93.85)])],
        ['3 zones: Core (no human activity), Buffer (research), Transition (people live).', 'Programme: UNESCO Man and the Biosphere (MAB), 1971.'])
    return h

def rivers():
    rnd = random.Random('rivers')
    parts = [banner('River Tributaries', 'Left and right bank, looking downstream', BLUE, rnd)]
    data = [('Indus', 'Zanskar, Jhelum, Chenab, Ravi, Beas, Satluj', 'Shyok, Gilgit, Kabul, Kurram, Gomal'),
            ('Ganga', 'Ramganga, Gomti, Ghaghara, Gandak, Kosi, Mahananda', 'Yamuna, Tamsa, Son, Punpun'),
            ('Yamuna', 'Hindon', 'Chambal, Sindh, Betwa, Ken'),
            ('Brahmaputra', 'Dibang, Lohit, Burhi Dihing, Dhansiri, Kopili', 'Subansiri, Kameng, Manas, Sankosh, Teesta'),
            ('Godavari', 'Purna, Pranhita, Indravati, Sabari', 'Pravara, Manjira, Maner'),
            ('Krishna', 'Bhima, Dindi, Musi, Munneru', 'Koyna, Ghataprabha, Malaprabha, Tungabhadra'),
            ('Narmada', 'Banjar, Sher, Shakkar, Tawa', 'Hiran, Tendoni, Barna'),
            ('Kaveri', 'Hemavati, Shimsha, Arkavathi', 'Kabini, Bhavani, Noyyal, Amaravati'),
            ('Mahanadi', 'Seonath, Hasdeo, Mand, Ib', 'Ong, Tel, Jonk')]
    y = 108
    for i, (name, left, right) in enumerate(data):
        col, fill = PALETTE[i % len(PALETTE)]
        L, R = left.split(', '), right.split(', ')
        h = max(len(L), len(R)) * 34 + 62
        parts.append(sketch(12, y, 576, h, col, '#ffffff', rnd) + sketch(215, y + 8, 170, 30, col, fill, rnd, 2) + text(300, y + 30, name, 20, col, 700, 'middle'))
        parts.append(text(40, y + 30, 'LEFT', 14, col, 700) + text(560, y + 30, 'RIGHT', 14, col, 700, 'end'))
        parts.append(f'<path d="M300,{y+40} C290,{y+h*0.45} 312,{y+h*0.65} 300,{y+h-12}" fill="none" stroke="#38bdf8" stroke-width="12" stroke-linecap="round"/>')
        parts.append(f'<path d="M292,{y+h-20} L300,{y+h-6} L308,{y+h-20}" fill="none" stroke="#0369a1" stroke-width="3"/>')
        for side, names in ((-1, L), (1, R)):
            for k, t in enumerate(names):
                ty = y + 60 + k * 34
                x_end = 300 + side * 100
                parts.append(f'<path d="M{x_end},{ty-6} Q{300+side*45},{ty-4} {300+side*5},{ty+14}" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>')
                parts.append(text(x_end + side * 6, ty, t, 18, INK, 700 if t == 'Yamuna' else 400, 'start' if side > 0 else 'end'))
        y += h + 16
    return save('river-tributaries', parts, y)

def sangam():
    rnd = random.Random('sangam')
    parts = [banner('Sangam / River Meetings', 'Which two rivers meet where', CYAN, rnd)]
    groups = [('Panch Prayag (upstream to downstream)', [('Alaknanda', 'Dhauliganga', 'Vishnuprayag'), ('Alaknanda', 'Nandakini', 'Nandaprayag'),
                ('Alaknanda', 'Pindar', 'Karnaprayag'), ('Alaknanda', 'Mandakini', 'Rudraprayag'),
                ('Alaknanda', 'Bhagirathi', 'Devprayag: Ganga begins'), ('Ganga', 'Yamuna', 'Prayagraj (Triveni Sangam)')]),
              ('North', [('Indus', 'Zanskar', 'Nimmu, Ladakh'), ('Chandra', 'Bhaga', 'Tandi: Chenab begins'),
                ('Satluj', 'Spiti', 'Khab, Himachal'), ('Beas', 'Satluj', 'Harike, Punjab')]),
              ('South', [('Tunga', 'Bhadra', 'Kudli: Tungabhadra'), ('Krishna', 'Malaprabha', 'Kudalasangama'),
                ('Kaveri', 'Kabini', 'T. Narasipura'), ('Kaveri', 'Bhavani', 'Bhavani, Tamil Nadu')])]
    y, i = 108, 0
    for head, items in groups:
        parts.append(sketch(60, y, 480, 32, BLUE, '#dbeafe', rnd, 2) + text(300, y + 22, head, 18, BLUE, 700, 'middle'))
        y += 46
        for k in range(0, len(items), 2):
            for c, (a, b, place) in enumerate(items[k:k + 2]):
                col, fill = PALETTE[i % len(PALETTE)]; i += 1
                x = 12 + c * 292
                m = x + 142
                parts.append(sketch(x, y, 284, 150, col, '#ffffff', rnd))
                parts.append(text(x + 12, y + 26, a, 17, INK, 700) + text(x + 272, y + 26, b, 17, INK, 700, 'end'))
                parts.append(f'<path d="M{x+46},{y+36} Q{x+80},{y+80} {m},{y+80} Q{x+204},{y+80} {x+238},{y+36}" fill="none" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>')
                parts.append(f'<line x1="{m}" y1="{y+80}" x2="{m}" y2="{y+108}" stroke="#0369a1" stroke-width="11" stroke-linecap="round"/><circle cx="{m}" cy="{y+80}" r="8" fill="{col}"/>')
                parts.append(sketch(x + 12, y + 114, 260, 28, col, fill, rnd, 1.5) + text(m, y + 134, place, 16, col, 700, 'middle'))
            y += 164
    return save('river-sangam', parts, y)

def soils():
    rnd = random.Random('soils')
    parts = [banner('Soil Types of India', '8 types (ICAR classification)', ORANGE, rnd)]
    data = [('Alluvial', '#d6b98c', 'Northern plains and river deltas', 'Rice, wheat, sugarcane', 'Largest area, about 40%. New = khadar, old = bhangar'),
            ('Black (Regur)', '#3f3a36', 'Deccan trap: Maharashtra, Gujarat, MP', 'Cotton, soybean', 'Formed from basalt, holds water, cracks in summer'),
            ('Red and Yellow', '#c2562f', 'Tamil Nadu, Karnataka, Odisha, Chhattisgarh', 'Millets, pulses, groundnut', 'Red from iron oxide, yellow when hydrated'),
            ('Laterite', '#a3492a', 'Western Ghats, Kerala, Meghalaya', 'Tea, coffee, cashew', 'Leaching in heavy rain with high temperature'),
            ('Arid (Desert)', '#e8c872', 'West Rajasthan, Kutch', 'Bajra, guar (with irrigation)', 'Sandy, little humus, more salts'),
            ('Saline and Alkaline', '#d9d6cc', 'Kutch, Punjab, Haryana, UP patches', 'Barley; reclaim with gypsum', 'Also called reh, usar or kallar'),
            ('Peaty and Marshy', '#4b5d3a', 'Kerala (Kari), Sundarbans', 'Rice, jute', 'Very high organic matter, acidic'),
            ('Forest and Mountain', '#6b4f35', 'Himalayan and hill slopes', 'Tea, fruits, spices', 'Rich in humus in valleys, thin on high slopes')]
    y = 108
    for i, (name, soil, where, crops, feature) in enumerate(data):
        col, fill = PALETTE[i % len(PALETTE)]
        rows = [('Where', where), ('Crops', crops), ('Key', feature)]
        lines = [(k, wrap(v, 38)) for k, v in rows]
        h = max(56 + sum(len(v) * 23 + 4 for _, v in lines), 170)
        parts.append(sketch(12, y, 576, h, col, '#ffffff', rnd) + sketch(26, y + 9, 250, 30, col, fill, rnd, 2) + text(40, y + 31, f'{i+1}. {name}', 19, col, 700))
        cy = y + 66
        for k, v in lines:
            parts.append(text(30, cy, k + ':', 17, col, 700))
            for line in v:
                parts.append(text(100, cy, line, 17)); cy += 23
            cy += 4
        # soil column with a plant on top
        x = 500
        parts.append(sketch(x, y + 48, 70, h - 62, INK, soil, rnd, 2))
        parts.append(f'<path d="M{x+35},{y+48} q-2,-22 0,-30 M{x+35},{y+30} q-18,-12 -24,2 q14,10 24,-2 M{x+35},{y+24} q18,-14 24,0 q-12,12 -24,0" fill="#86efac" stroke="#16a34a" stroke-width="2.5"/>')
        for _ in range(16):
            parts.append(f'<circle cx="{x+rnd.uniform(10,60):.0f}" cy="{rnd.uniform(y+60, y+h-24):.0f}" r="{rnd.uniform(1.5,3.5):.1f}" fill="#ffffff" opacity="0.45"/>')
        y += h + 16
    return save('soil-types', parts, y)

TOPICS = [
    ('lakes', '💧 Lakes', lakes), ('mountain-passes', '⛰️ Mountain Passes', passes), ('waterfalls', '🌊 Waterfalls', waterfalls),
    ('river-tributaries', '🏞️ River Tributaries', rivers), ('river-sangam', '🔀 Sangam (River Meetings)', sangam),
    ('dams-projects', '🏗️ Dams and Projects', dams), ('national-parks', '🐅 National Parks', parks),
    ('biosphere-reserves', '🌳 Biosphere Reserves', biosphere), ('soil-types', '🟤 Soil Types', soils)]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    topics = []
    for name, title, build in TOPICS:
        height = build()
        topics.append({'topic_id': 'viz-' + name, 'topic_title': title, 'notes_list': [{
            'id': 'viz-' + name, 'title': title.split(' ', 1)[1], 'tags': ['geography'], 'basic_overview': title.split(' ', 1)[1],
            'map': {'file': f'data/diagrams/geography/{name}.svg', 'vbw': W, 'vbh': height, 'caption': 'Tap and hold the poster to open or save it.'}}]})
    chapter = {'chapter_title': 'Geography Visual Revision', 'topics': topics}
    with open(os.path.join(ROOT, 'data/notes/govt-exam/gs/geography-visual.json'), 'w', encoding='utf-8') as f:
        json.dump(chapter, f, ensure_ascii=False, indent=1)
