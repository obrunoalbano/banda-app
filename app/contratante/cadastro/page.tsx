import { ContractorRegisterForm } from "@/components/contractor/ContractorRegisterForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Criar conta de contratante" };

export default function ContratanteCadastroPage() {
  return <ContractorRegisterForm />;
}
