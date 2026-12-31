// Arquivos gerados só no navegador, a partir da versão já limpa para a trajetória.
import type { TrajectoryFile } from "@/data/types";
import { timelineOf } from "@/data/trajetoria";
export function downloadBlob(blob: Blob, filename: string) {
 const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
export async function downloadTrajectoryPdf(file:TrajectoryFile) {
 const {jsPDF}=await import("jspdf");const doc=new jsPDF({format:"a4",unit:"mm"});
 doc.setProperties({title:"Trajetória do aluno",author:"",subject:"Trajetória trazida pela família"});
 let y=20;const write=(text:string,size=11,bold=false)=>{doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);const lines=doc.splitTextToSize(text,170) as string[];for(const line of lines){if(y>275){doc.addPage();y=20;}doc.text(line,20,y);y+=size===16?8:6;}y+=2;};
 write("Trajetória do aluno",16,true);write(file.student.name,13,true);write(`Nascimento: ${file.student.birthDate.slice(8,10)}/${file.student.birthDate.slice(5,7)}/${file.student.birthDate.slice(0,4)}`);write("Selecionada e trazida pela família.");
 for(const year of timelineOf(file)){write(year.year,14,true);for(const month of year.months){write(month.month,12,true);for(const area of month.areas){write(area.area,11,true);for(const item of area.items)write(item.text);}}}
 if(file.grades){write(`Notas · ${file.grades.year}`,14,true);for(const s of file.grades.subjects)write(`${s.subject}: ${s.values.map((v,i)=>`${file.grades!.stages[i]}: ${v}`).join(" · ")}`);}
 const total=doc.getNumberOfPages();for(let i=1;i<=total;i++){doc.setPage(i);doc.setFontSize(9);doc.text(`${i} / ${total}`,190,287,{align:"right"});}
 downloadBlob(doc.output("blob"),"trajetoria.pdf");
}
