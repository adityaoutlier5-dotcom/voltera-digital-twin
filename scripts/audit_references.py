"""Read upstream metadata and representative source; never vendor it into the app."""
import concurrent.futures, json, pathlib, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[1] / 'docs' / 'upstream-audit'
REPOS = ['NAICNO/wp7-UC2-pem-electrolyzer-digital-twin','santiagoavilaunal/DigitalTwinElectrolizadorPEM','Adarsh-Kmt/Hydrogen-Electrolyser-Digital-Twin','sajjad-zeinali/pem-electrolyzer-0d','MatinShahin/digital-oil-field','j03rul4nd/digital-twin-water','adityapratamaf/industrial-digital-twin-fe','CanGems/DWSIM','CoolProp/CoolProp','guaiguaiguai1/OPC-UA-DigitalTwin-Platform','LakshmiSanjeev/chemical-plant-digital-twin','FreeOpcUa/opcua-asyncio','alicevision/meshroom','mrdoob/three.js','pmndrs/react-three-fiber']
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'Voltera-reference-review'}), timeout=40).read()
def audit(repo):
    folder = ROOT / repo.replace('/', '__'); folder.mkdir(parents=True, exist_ok=True)
    try:
        meta = json.loads(get('https://api.github.com/repos/'+repo))
        branch = meta['default_branch']
        tree = json.loads(get(f'https://api.github.com/repos/{repo}/git/trees/{branch}?recursive=1'))
        (folder/'metadata.json').write_text(json.dumps(meta,indent=2),encoding='utf8')
        (folder/'tree.json').write_text(json.dumps(tree,indent=2),encoding='utf8')
        files = [x['path'] for x in tree.get('tree',[]) if x['type']=='blob']
        docs = [p for p in files if '/' not in p and any(s in p.lower() for s in ['readme','license','copying','requirements','package.json','pyproject'])]
        source = [p for p in files if p.endswith(('.py','.tsx','.ts','.js','.cs','.cpp','.m')) and not any(s in p.lower() for s in ['test','vendor','node_modules','dist/','lock'])]
        source.sort(key=lambda p: (not any(s in p.lower() for s in ['model','simulat','electro','app.','main.','client']),len(p)))
        selected = (docs + source[:5])[:14]
        for p in selected:
            try: (folder/p.replace('/','__')).write_bytes(get(f'https://raw.githubusercontent.com/{repo}/{branch}/{p}')[:250000])
            except Exception as e: print(repo,p,str(e))
        result={'repo':repo,'license':(meta.get('license') or {}).get('spdx_id','Unspecified'),'branch':branch,'files_reviewed':selected,'description':meta.get('description')}
    except Exception as e: result={'repo':repo,'error':str(e)}
    print(json.dumps(result)); return result
if __name__=='__main__':
    ROOT.mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool: results=list(pool.map(audit,REPOS))
    (ROOT/'index.json').write_text(json.dumps(results,indent=2),encoding='utf8')
