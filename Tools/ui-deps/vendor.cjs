'use strict';
// Rebuild browser-side dependencies with npm ci, then node vendor.cjs.
const fs=require('node:fs'),path=require('node:path');
const deps=process.env.GELSEQ_DEPENDENCIES||__dirname,dir=path.join(deps,'node_modules');
const web=path.resolve(__dirname,'../../Web');
const esbuild=require(path.join(dir,'esbuild'));
const js=esbuild.buildSync({stdin:{contents:"export {Molecule, CanvasEditor, Resources} from 'openchemlib'",resolveDir:deps},bundle:true,minify:true,write:false,globalName:'OCL',platform:'browser',format:'iife',target:['safari16','chrome120']}).outputFiles[0].text;
fs.writeFileSync(path.join(web,'ocl.js'),'/* OpenChemLib, BSD-3-Clause. See third-party/ */\nfunction loadOCL(){'+js+'\nreturn OCL}\n');
fs.writeFileSync(path.join(web,'editor-resources.js'),'function setupEditor(O){O.Resources.register('+fs.readFileSync(path.join(dir,'openchemlib/dist/resources.json'),'utf8')+')}\n');
fs.copyFileSync(path.join(dir,'indigo-ketcher/indigo-ketcher-norender.js'),path.join(web,'indigo.js'));
fs.copyFileSync(path.join(dir,'fflate/umd/index.js'),path.join(web,'fflate.js'));
for(const lib of ['fflate','indigo-ketcher','openchemlib']) fs.copyFileSync(path.join(dir,lib,'LICENSE'),path.join(web,'third-party',lib+'.txt'));
