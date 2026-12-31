import { createFileRoute, Link } from "@tanstack/react-router";
import { FamilyTrajectory } from "@/components/trajectory/Trajectory";
import { getFamilyChildren, getFormerStudents, useAppState } from "@/data/store";
export const Route=createFileRoute("/familia_/trajetoria")({
 staticData:{sitemap:false},
 validateSearch:(s:Record<string,unknown>):{filho?:string}=>({...typeof s["filho"]==="string"?{filho:s["filho"]}:{}}),
 head:()=>({meta:[{title:"Levar a trajetória — Kuida"},{name:"description",content:"A família seleciona a trajetória do filho para levar para outra escola."},{name:"robots",content:"noindex"},{property:"og:title",content:"Levar a trajetória — Kuida"},{property:"og:description",content:"Trajetória selecionada e trazida pela família."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}]}),
 component:Page,
});
function Page(){const state=useAppState();const {filho}=Route.useSearch();const id=filho??getFamilyChildren(state)[0]?.studentId??getFormerStudents(state)[0]?.id;return <div className="space-y-4"><Link to="/familia" className="focus-calm inline-flex min-h-11 items-center text-sm text-primary print:hidden">Voltar para o portal</Link>{id?<FamilyTrajectory key={id} studentId={id}/>:<p>Nenhuma trajetória disponível.</p>}</div>;}
