export type Vertical = "Ativo de Renda" | "Condomínio" | "Incorporação" | "Loteamento" | "Multipropriedade";

export type Tier = "A" | "B" | "C" | "D";

export type Tendencia = "melhora" | "estável" | "piora";

export interface Empreendimento {
  id: number;
  nome: string;
  vertical: Vertical;
  tier: Tier;
  rankVertical: number;
  rankGestor: number;
  inadimpMensal: number;
  varMoM: number;
  u6m: number;
  u12m: number;
  mediaHist: number;
  tendencia: Tendencia;
  partVertical: number;
  partCarteira: number;
  movRank: number; // positive = subiu, negative = caiu
  gestor: string;
}

export interface EvolucaoMensal {
  mes: string;
  inadimplencia: number;
  meta: number;
}

export const evolucaoMensal: EvolucaoMensal[] = [
  { mes: "Ago/25", inadimplencia: 8.2, meta: 7.0 },
  { mes: "Set/25", inadimplencia: 7.8, meta: 7.0 },
  { mes: "Out/25", inadimplencia: 9.1, meta: 7.0 },
  { mes: "Nov/25", inadimplencia: 8.5, meta: 7.0 },
  { mes: "Dez/25", inadimplencia: 10.2, meta: 7.0 },
  { mes: "Jan/26", inadimplencia: 9.4, meta: 7.0 },
];

export interface VerticalResumo {
  vertical: Vertical;
  inadimplencia: number;
  variacao: number;
  empreendimentos: number;
}

export const verticalResumo: VerticalResumo[] = [
  { vertical: "Ativo de Renda", inadimplencia: 6.3, variacao: -0.8, empreendimentos: 12 },
  { vertical: "Condomínio", inadimplencia: 11.2, variacao: 1.4, empreendimentos: 28 },
  { vertical: "Incorporação", inadimplencia: 7.8, variacao: -0.3, empreendimentos: 15 },
  { vertical: "Loteamento", inadimplencia: 14.5, variacao: 2.1, empreendimentos: 9 },
  { vertical: "Multipropriedade", inadimplencia: 18.7, variacao: -1.2, empreendimentos: 6 },
];

export const empreendimentos: Empreendimento[] = [
  { id: 1, nome: "Res. Alto da Colina", vertical: "Incorporação", tier: "A", rankVertical: 1, rankGestor: 2, inadimpMensal: 3.2, varMoM: -1.1, u6m: 4.1, u12m: 4.8, mediaHist: 5.2, tendencia: "melhora", partVertical: 8.5, partCarteira: 2.1, movRank: 3, gestor: "Ana Costa" },
  { id: 2, nome: "Cond. Parque Verde", vertical: "Condomínio", tier: "A", rankVertical: 1, rankGestor: 1, inadimpMensal: 4.1, varMoM: -0.5, u6m: 5.0, u12m: 5.3, mediaHist: 5.8, tendencia: "melhora", partVertical: 12.3, partCarteira: 3.8, movRank: 1, gestor: "Pedro Lima" },
  { id: 3, nome: "Ed. Corporate Tower", vertical: "Ativo de Renda", tier: "A", rankVertical: 1, rankGestor: 1, inadimpMensal: 2.1, varMoM: -0.3, u6m: 2.8, u12m: 3.1, mediaHist: 3.5, tendencia: "melhora", partVertical: 15.2, partCarteira: 4.5, movRank: 0, gestor: "Carlos Mendes" },
  { id: 4, nome: "Lot. Jardim Europa", vertical: "Loteamento", tier: "B", rankVertical: 2, rankGestor: 3, inadimpMensal: 8.7, varMoM: 1.2, u6m: 7.9, u12m: 8.1, mediaHist: 7.5, tendencia: "piora", partVertical: 18.0, partCarteira: 2.8, movRank: -2, gestor: "Ana Costa" },
  { id: 5, nome: "Res. Vista Mar", vertical: "Multipropriedade", tier: "C", rankVertical: 3, rankGestor: 4, inadimpMensal: 18.3, varMoM: -2.1, u6m: 19.5, u12m: 20.1, mediaHist: 21.0, tendencia: "melhora", partVertical: 22.0, partCarteira: 1.5, movRank: 2, gestor: "Juliana Reis" },
  { id: 6, nome: "Cond. Solar I", vertical: "Condomínio", tier: "B", rankVertical: 5, rankGestor: 3, inadimpMensal: 9.8, varMoM: 0.7, u6m: 9.1, u12m: 9.5, mediaHist: 8.8, tendencia: "piora", partVertical: 6.2, partCarteira: 1.9, movRank: -3, gestor: "Pedro Lima" },
  { id: 7, nome: "Ed. Business Park", vertical: "Ativo de Renda", tier: "A", rankVertical: 2, rankGestor: 2, inadimpMensal: 3.5, varMoM: 0.2, u6m: 3.2, u12m: 3.0, mediaHist: 3.3, tendencia: "estável", partVertical: 11.8, partCarteira: 3.5, movRank: 0, gestor: "Carlos Mendes" },
  { id: 8, nome: "Lot. Reserva do Vale", vertical: "Loteamento", tier: "C", rankVertical: 5, rankGestor: 5, inadimpMensal: 16.2, varMoM: 3.4, u6m: 14.0, u12m: 13.2, mediaHist: 12.0, tendencia: "piora", partVertical: 10.5, partCarteira: 1.6, movRank: -4, gestor: "Juliana Reis" },
  { id: 9, nome: "Res. Montanha Azul", vertical: "Incorporação", tier: "B", rankVertical: 4, rankGestor: 3, inadimpMensal: 7.5, varMoM: -0.8, u6m: 8.0, u12m: 8.5, mediaHist: 9.0, tendencia: "melhora", partVertical: 5.8, partCarteira: 1.4, movRank: 1, gestor: "Marcos Oliveira" },
  { id: 10, nome: "Cond. Bela Vista II", vertical: "Condomínio", tier: "A", rankVertical: 2, rankGestor: 1, inadimpMensal: 5.2, varMoM: -0.1, u6m: 5.5, u12m: 5.7, mediaHist: 6.0, tendencia: "estável", partVertical: 9.1, partCarteira: 2.8, movRank: 0, gestor: "Pedro Lima" },
  { id: 11, nome: "Ed. Prime Office", vertical: "Ativo de Renda", tier: "B", rankVertical: 4, rankGestor: 3, inadimpMensal: 6.8, varMoM: 0.9, u6m: 6.0, u12m: 5.8, mediaHist: 5.5, tendencia: "piora", partVertical: 8.3, partCarteira: 2.5, movRank: -1, gestor: "Carlos Mendes" },
  { id: 12, nome: "Multi. Resort Praia", vertical: "Multipropriedade", tier: "D", rankVertical: 5, rankGestor: 5, inadimpMensal: 24.5, varMoM: 1.8, u6m: 22.0, u12m: 21.5, mediaHist: 20.0, tendencia: "piora", partVertical: 28.0, partCarteira: 1.2, movRank: -2, gestor: "Juliana Reis" },
];
