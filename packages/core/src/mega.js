import {File as MegaFile} from "megajs";
import {findNodeById} from "./mega-tree.js";

const VIDEO_EXTS=new Set([".mp4",".m4v",".mkv",".webm",".mov",".avi",".mpeg",".mpg",".3gp",".ts",".mts",".m2ts",".ogv",".wmv",".flv"]);

export function mimeFor(name="") {
 const dot=name.lastIndexOf(".");
 const ext=dot>=0?name.slice(dot).toLowerCase():"";
 return ({".mp4":"video/mp4",".m4v":"video/mp4",".mkv":"video/x-matroska",".webm":"video/webm",".mov":"video/quicktime",".avi":"video/x-msvideo",".mpeg":"video/mpeg",".mpg":"video/mpeg",".3gp":"video/3gpp",".ts":"video/mp2t",".mts":"video/mp2t",".m2ts":"video/mp2t",".ogv":"video/ogg",".wmv":"video/x-ms-wmv",".flv":"video/x-flv"})[ext]||"application/octet-stream";
}

export async function resolveNode(source,video) {
 if(!source.root_folder_id||!source.folder_key) throw new Error("Source needs root_folder_id and folder_key");
 const root=MegaFile.fromURL(`https://mega.nz/folder/${source.root_folder_id}#${source.folder_key}`);
 await root.loadAttributes();
 if(!root.directory||!Array.isArray(root.children)) throw new Error("MEGA public folder could not be loaded");

 // If the admin scanned a nested-folder URL, restrict playback resolution to that subtree.
 let scanRoot=root;
 if (source.starting_folder_id) {
  scanRoot = findNodeById(root, source.starting_folder_id);
  if(!scanRoot||!scanRoot.directory) {
   const e=new Error("Selected MEGA subfolder was not found under the source folder");e.status=404;throw e;
  }
 }

 const found=findNodeById(scanRoot,video.mega_file_id);
 if(!found){const e=new Error("MEGA node not found under the selected source folder");e.status=404;throw e;}
 const ext=found.name?.slice(found.name.lastIndexOf(".")).toLowerCase();
 if(found.directory||!VIDEO_EXTS.has(ext)){const e=new Error("Node is not a supported video");e.status=415;throw e;}
 return {node:found,meta:{
  file_name: video.display_title || found.name || video.original_filename || "video",
  original_file_name:found.name||video.original_filename||"video",
  file_size:Number(found.size||video.file_size||0),
  mime_type:video.mime_type||mimeFor(found.name)
 }};
}
