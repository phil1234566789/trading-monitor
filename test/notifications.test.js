import {describe,it,expect} from 'vitest';
import {secretMatches,sendPushover} from '../supabase/functions/_shared/notifications.js';
describe('server notification boundaries',()=>{
 it('checks password without accepting empty or malformed values',async()=>{
  expect(await secretMatches('abc','abc')).toBe(true);expect(await secretMatches('abd','abc')).toBe(false);expect(await secretMatches(null,'abc')).toBe(false);expect(await secretMatches('','')).toBe(false);
 });
 it('requires both HTTP and provider acceptance',async()=>{
  const env=()=> 'test-secret';
  expect(await sendPushover('fixed test','title',env,async()=>new Response('{"status":1}',{status:200}))).toEqual({status:'accepted'});
  await expect(sendPushover('test','title',env,async()=>new Response('{"status":0}',{status:200}))).rejects.toThrow('rejected');
 });
});
