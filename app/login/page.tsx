import { createClient } from "@/lib/supabase/server";
import { getEmpresa } from "@/lib/empresa";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  const supabase = createClient();
  const empresa = await getEmpresa(supabase);

  return <LoginForm empresaNombre={empresa?.nombre} />;
}
