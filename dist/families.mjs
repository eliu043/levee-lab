// Families of the established blocks. Every name and date is invented for the game; the mix of
// surnames reflects the communities of the lower Barataria basin (Cajun and Creole, Black,
// Vietnamese, Isleño, Croatian, Houma), not any real household.
const SURNAMES=['Theriot','Boudreaux','Hebert','Landry','Guidry','Robichaux','Bergeron','Thibodeaux','Dupre','Melancon',
 'Washington','Batiste','Joseph','Celestine','Pierre','Jackson','Williams','Encalade','Johnson','Francois',
 'Nguyen','Tran','Pham','Le','Vo','Dang',
 'Alfonso','Perez','Molero','Gonzales','Serpas','Nunez',
 'Jurisich','Popich','Vujnovich','Zibilich',
 'Verdin','Billiot','Dardar','Naquin',
 'Breaux','Arceneaux','Cheramie','Pitre','Toups','Matherne','Rodrigue','Gisclair',
 'Charles','Robinson','Harris','Lewis','Bui','Huynh','Phan','Alvarez','Ruiz','Marinovich',
 'Duplantis','Chauvin','Trosclair','Lirette','Ledet','Falgout','Ancar','Smith','Brown','Davis','Thomas','Mitchell',
 'Doan','Ngo','Truong','Reyes','Castillo','Morales','Ortiz','Sanchez','Kelly','Murphy','Patel','Ali',
 'LeBlanc','Fontenot','Comeaux','Babin','Gautreaux','Duet','Bourgeois','Folse','Brooks','Jones','Green','Scott',
 'Ly','Vu','Hoang','Lam','Acosta','Campo','Estopinal','Fernandez','Zuvich','Slavich','Parfait','Chaisson'];
const BLOCKS={2:'dense older block',3:'mid-density block',4:'single-family block'};

function hash(text){let h=2166136261;for(const c of String(text)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}

// One lead family per established home tile. Dense blocks hold several households; the lead family
// stands for them in reports.
// `arrived` marks newcomers who moved in during an earlier run (1 = the first run's year).
export function createFamilies(w,{arrived=0}={}){
 const used=new Set(w.tiles.flatMap(t=>[t.family,...(t.formerFamilies??[])].filter(f=>f&&['home','selling'].includes(f.status)).map(f=>SURNAMES.indexOf(f.name))));
 w.tiles.forEach((t,i)=>{
  if(!t.originalHome||t.type!=='developed'||t.dataCenter||t.family)return;
  // A newcomer never carries the name of the family that left the same house.
  const left=new Set((t.formerFamilies??[]).map(f=>SURNAMES.indexOf(f.name)));
  let n=hash(`${w.placeId}:family:${arrived}:${i}`)%SURNAMES.length;
  for(let k=0;k<SURNAMES.length&&(used.has(n)||left.has(n));k++)n=(n+7)%SURNAMES.length;
  used.add(n);if(used.size>=SURNAMES.length)used.clear();
  t.family=arrived?{name:SURNAMES[n],arrived,floods:0,status:'home',history:[]}:{name:SURNAMES[n],since:1948+hash(`${w.placeId}:since:${i}`)%68,floods:0,status:'home',history:[]};
 });
}
const ORDINAL=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];
export function ordinal(n){return ORDINAL[n-1]??`${n}th`}
// "here since 1978", or "newcomers, arrived in the second group's year".
export function sinceLabel(f){return f.arrived?`newcomers who arrived in term ${f.arrived}`:`here since ${f.since}`}
export function plural(name){return /(x|s|z|ch|sh)$/.test(name)?`${name}es`:`${name}s`}
export function familyLabel(t){
 if(!t?.family)return '';
 const others=({2:5,3:3}[t.coverCode]??0);
 return `The ${plural(t.family.name)}${others?` and ${others} other households`:''}`;
}
export function blockLabel(t){return BLOCKS[t.coverCode]??'block'}
export const STATUS_TEXT={home:'at home',selling:'house for sale',stayed:'stayed after repairs','sold-outside':'sold to an outside buyer','sold-developer':'sold to you (the Developer)','bought-out':'took the buyout'};
export function familyStatus(t){const f=t.family;return f?(f.status==='home'&&f.history.some(h=>h.what==='stayed')?STATUS_TEXT.stayed:STATUS_TEXT[f.status]):''}
