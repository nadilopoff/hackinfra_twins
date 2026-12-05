import json,math,sys,collections
d=json.load(open('backend/data/cache/osm_raw.json'))
N={e['id']:e for e in d['elements'] if e['type']=='node'}
W=[e for e in d['elements'] if e['type']=='way']
def chains(pred):
    ws=[w for w in W if pred(w.get('tags',{}))]
    start=collections.defaultdict(list)
    for w in ws: start[w['nodes'][0]].append(w)
    ends={w['nodes'][-1] for w in ws}
    used=set(); out=[]
    for w in ws:
        if w['nodes'][0] in ends: continue
        ch=[w]; used.add(w['id'])
        while True:
            nx=[x for x in start.get(ch[-1]['nodes'][-1],[]) if x['id'] not in used]
            if not nx: break
            ch.append(nx[0]); used.add(nx[0]['id'])
        out.append(ch)
    for w in ws:
        if w['id'] not in used: out.append([w])
    return out
def coords(ch):
    ns=[]
    for w in ch: ns+= w['nodes'] if not ns else w['nodes'][1:]
    return [(N[n]['lon'],N[n]['lat']) for n in ns if n in N]
def length(c):
    return sum(math.hypot((b[0]-a[0])*math.cos(math.radians(a[1]))*111320,(b[1]-a[1])*110540) for a,b in zip(c,c[1:]))
if __name__=='__main__':
    names=sys.argv[1:]
    for nm in names:
        for ch in chains(lambda t: t.get('name')==nm):
            c=coords(ch); t=ch[0]['tags']
            print(f"{nm[:30]:30} {t['highway']:10} ways={len(ch):2} {length(c):6.0f}m  {c[0][0]:.4f},{c[0][1]:.4f} -> {c[-1][0]:.4f},{c[-1][1]:.4f} lanes={t.get('lanes')} max={t.get('maxspeed')}")
