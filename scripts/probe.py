import requests,time,json
from pathlib import Path
headers={'User-Agent':'PrzychodniePolska/1.0 (https://przychodnie-polska-marek.netlify.app; directory preparation)'}
query='[out:json][timeout:60];node[amenity=clinic](49,14.1,54.9,24.2);out tags;'
for endpoint in ['https://overpass.private.coffee/api/interpreter','https://maps.vk.com/osm/tools/overpass/api/interpreter']:
    try:
        started=time.time()
        response=requests.get(endpoint,params={'data':query},headers=headers,timeout=80)
        print(endpoint,response.status_code,round(time.time()-started),response.text[:120],flush=True)
        data=response.json()
        if 'elements' in data and 'remark' not in data:
            print('items',len(data['elements']),flush=True)
    except Exception as error:print(str(error)[:120],flush=True)
