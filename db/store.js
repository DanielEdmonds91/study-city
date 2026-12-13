const fixedMapSaveKey='owner-city-fixed-map-v1';
export async function loadCity(db){
 const upgrades=await db.prepare('SELECT payload FROM city_save WHERE id = ?').bind('owner-city-visual-upgrades-v1').first();
 const lowerWater=upgrades||await db.prepare('SELECT payload FROM city_save WHERE id = ?').bind('owner-city-fixed-map-v4').first();
 const balanced=lowerWater||await db.prepare('SELECT payload FROM city_save WHERE id = ?').bind('owner-city-fixed-map-v3').first();
 const expanded=balanced||await db.prepare('SELECT payload FROM city_save WHERE id = ?').bind('owner-city-fixed-map-v2').first();
 const current=expanded||await db.prepare('SELECT payload FROM city_save WHERE id = ?').bind(fixedMapSaveKey).first();
 const legacy=current||await db.prepare('SELECT payload FROM city_save WHERE id = ?').bind('owner-city').first();
 return legacy?JSON.parse(legacy.payload):null;
}
export async function saveCity(db,payload){
 // Preserve earlier map saves and version 87 for rollback.
 const key=payload.game.planVersion===1?'owner-city-visual-upgrades-v1':payload.game.mapVersion===4?'owner-city-fixed-map-v4':payload.game.mapVersion===3?'owner-city-fixed-map-v3':payload.game.cells.length===1024?'owner-city-fixed-map-v2':payload.game.cells.length===256?fixedMapSaveKey:'owner-city';
 await db.prepare('INSERT INTO city_save (id,payload,updated_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at').bind(key,JSON.stringify(payload),Date.now()).run();
}
