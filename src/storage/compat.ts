// The last release before the extra dash bit. Legacy tapes have that bit clear.
export function compatible(saved:string, rules:string){
  return saved===rules || (saved==='94cc84aa8d26f7fe' && rules.length===16);
}
