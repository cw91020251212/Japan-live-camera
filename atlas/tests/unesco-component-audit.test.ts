import {describe,it,expect} from 'vitest';
import audit from '../data/unesco-component-audit.json';

describe('UNESCO component coverage audit pilot',()=>{
  it('contains the four pilot properties and every official component record',()=>{
    expect(audit.components).toHaveLength(27);
    expect(new Set(audit.components.map(item=>item.heritageId))).toEqual(new Set(['734','1246','1277','1449']));
    expect(new Set(audit.components.map(item=>item.componentId)).size).toBe(27);
    expect(audit.components.every(item=>item.sourceUrl.endsWith('/maps/'))).toBe(true);
    expect(audit.components.every(item=>item.latitude>=20&&item.latitude<=46&&item.longitude>=122&&item.longitude<=154)).toBe(true);
    expect(audit.components.every(item=>item.label&&item.labelHans&&item.officialName)).toBe(true);
  });

  it('keeps official component numbering, including revised and bis identifiers',()=>{
    expect(audit.components.filter(item=>item.heritageId==='734').map(item=>item.componentId)).toEqual(['734-001','734-002','734-003','734-004']);
    expect(audit.components.filter(item=>item.heritageId==='1277').map(item=>item.componentId)).toEqual(['1277rev-001','1277rev-002','1277rev-003','1277rev-004','1277rev-005']);
    expect(audit.components.filter(item=>item.heritageId==='1449').map(item=>item.componentId)).toEqual(['1449-001','1449-002','1449-003','1449-004']);
    expect(audit.components.filter(item=>item.heritageId==='1246').map(item=>item.componentId)).toEqual([
      '1246bis-001a','1246bis-001b','1246bis-001c','1246bis-001d','1246bis-001e','1246bis-001f','1246bis-001g','1246bis-001h','1246bis-001i',
      '1246bis-002a','1246bis-002b','1246bis-003a','1246bis-003b','1246bis-003c'
    ]);
  });

  it('represents Iwami shared coordinates without pretending they are independent markers',()=>{
    const iwami=audit.components.filter(item=>item.heritageId==='1246');
    const shared=iwami.filter(item=>item.representation==='covered-shared');
    expect(shared).toHaveLength(5);
    expect(new Set(shared.map(item=>item.markerId)).size).toBe(1);
    expect(new Set(shared.map(item=>`${item.latitude},${item.longitude}`))).toEqual(new Set(['35.1072222222,132.4375']));
    expect(iwami.find(item=>item.componentId==='1246bis-001a')?.representation).toBe('covered-independent');
  });

  it('does not count missing components as covered markers',()=>{
    const missing=audit.components.filter(item=>item.representation==='missing');
    expect(missing).toHaveLength(14);
    expect(missing.every(item=>!item.markerId)).toBe(true);
  });
});
