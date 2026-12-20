import type { Metadata } from "next";
import ApartmentIcon from "@mui/icons-material/Apartment";
import KeyIcon from "@mui/icons-material/Key";
import LogoutIcon from "@mui/icons-material/Logout";
import SecurityIcon from "@mui/icons-material/Security";
import StorefrontIcon from "@mui/icons-material/Storefront";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import BuildOutlinedIcon from "@mui/icons-material/BuildOutlined";
import ChatOutlinedIcon from "@mui/icons-material/ChatOutlined";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";

import NextLink from "@/components/next-link";
import { SkipLink } from "@/components/skip-link";
import { ROLE_LABELS } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { logout } from "../login/actions";

export const metadata: Metadata = {
  title: "Panel | LUMA",
};

export const dynamic = "force-dynamic";

export default async function PanelPage() {
  if (!isSupabaseConfigured) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select(
      "rol, apto_id, activo, debe_cambiar_password, seguridad_configurada",
    )
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    redirect("/login");
  }

  if (
    perfil.rol === "VECINO" &&
    (perfil.debe_cambiar_password || !perfil.seguridad_configurada)
  ) {
    redirect("/primer-ingreso");
  }

  let apto: { codigo: string } | null = null;
  if (perfil?.apto_id) {
    const { data } = await supabase
      .from("aptos")
      .select("codigo")
      .eq("id", perfil.apto_id)
      .maybeSingle();
    apto = data;
  }

  const rolLabel = perfil?.rol ? (ROLE_LABELS[perfil.rol] ?? perfil.rol) : "Sin perfil";
  const esVecino = perfil?.rol === "VECINO";
  const cobranzaTitle = esVecino ? "Mi estado de cuenta" : "Cobranza";
  const cobranzaDescription = esVecino
    ? "Consulta tus recibos, pagos aplicados y saldo pendiente."
    : "Revisa la relación del periodo, pagos, saldos y deuda acumulada.";
  const cobranzaAction = esVecino ? "Ver mi estado de cuenta" : "Abrir cobranza";
  const gasTitle = esVecino ? "Mi gas" : "Cuota de gas";
  const gasDescription = esVecino
    ? "Consulta tus cuotas de gas y pagos registrados."
    : "Configura el periodo, genera cuotas y registra pagos de gas.";
  const gasAction = esVecino ? "Ver mi gas" : "Abrir gas";

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <SkipLink />
      <AppBar position="static" sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ gap: 2 }}>
            <Typography variant="h6" component="p" sx={{ flexGrow: 1 }}>
              LUMA
            </Typography>
            <Chip
              size="small"
              label={rolLabel}
              color={perfil?.activo ? "primary" : "default"}
              variant="outlined"
            />
            {perfil?.rol === "ADMIN" ? (
              <Button
                component={NextLink}
                href="/panel/claves"
                variant="outlined"
                size="small"
                startIcon={<KeyIcon />}
              >
                Claves
              </Button>
            ) : null}
            {perfil?.rol === "VECINO" ? (
              <Button
                component={NextLink}
                href="/panel/seguridad"
                variant="outlined"
                size="small"
                startIcon={<SecurityIcon />}
              >
                Seguridad
              </Button>
            ) : null}
            <form action={logout}>
              <Button type="submit" variant="outlined" size="small" startIcon={<LogoutIcon />}>
                Salir
              </Button>
            </form>
          </Toolbar>
        </Container>
      </AppBar>

      <Container
        component="main"
        id="contenido"
        tabIndex={-1}
        maxWidth="lg"
        sx={{ py: { xs: 4, md: 6 } }}
      >
        <Stack direction="row" spacing={2.5} sx={{ alignItems: "center", mb: 4 }}>
          <Avatar sx={{ bgcolor: "primary.main", width: 52, height: 52 }}>
            {apto?.codigo?.replace(/\D/g, "").slice(0, 2) ?? "LU"}
          </Avatar>
          <Box>
            <Typography variant="overline" color="text.secondary">
              {perfil.rol === "ADMIN" ? "Panel de administración" : "Panel del vecino"}
            </Typography>
            <Typography variant="h4" component="h1">
              {apto ? `Apartamento ${apto.codigo}` : "Hola de nuevo"}
            </Typography>
          </Box>
        </Stack>

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="h6" component="h2" gutterBottom>
                  Mi cuenta
                </Typography>
                <Stack spacing={1.25} sx={{ mt: 2 }}>
                  <Typography variant="body2">
                    <Box component="span" sx={{ color: "text.secondary" }}>
                      Rol:{" "}
                    </Box>
                    {rolLabel}
                  </Typography>
                  <Typography variant="body2">
                    <Box component="span" sx={{ color: "text.secondary" }}>
                      Apartamento:{" "}
                    </Box>
                    {apto?.codigo ?? "No asignado"}
                  </Typography>
                  <Typography variant="body2">
                    <Box component="span" sx={{ color: "text.secondary" }}>
                      Estado:{" "}
                    </Box>
                    {perfil?.activo ? "Activo" : "Inactivo"}
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 3 }}>
                <Stack
                  spacing={2}
                  sx={{ height: "100%", justifyContent: "space-between" }}
                >
                  <Box>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="h6" component="h2">
                        Cartelera
                      </Typography>
                      <Chip
                        size="small"
                        label="Disponible"
                        color="success"
                        variant="outlined"
                      />
                    </Stack>
                    <Typography color="text.secondary" sx={{ mt: 2 }}>
                      Anuncios, normativas y comunicados de la junta.
                    </Typography>
                  </Box>
                  <Button
                    component={NextLink}
                    href="/panel/cartelera"
                    variant="contained"
                    size="small"
                    startIcon={<CampaignOutlinedIcon />}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    Abrir cartelera
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 3 }}>
                <Stack
                  spacing={2}
                  sx={{ height: "100%", justifyContent: "space-between" }}
                >
                  <Box>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="h6" component="h2">
                        Averías
                      </Typography>
                      <Chip
                        size="small"
                        label="Disponible"
                        color="success"
                        variant="outlined"
                      />
                    </Stack>
                    <Typography color="text.secondary" sx={{ mt: 2 }}>
                      {esVecino
                        ? "Reporta una avería con foto y sigue su estado hasta el cierre."
                        : "Gestiona las averías reportadas, su estado e historial."}
                    </Typography>
                  </Box>
                  <Button
                    component={NextLink}
                    href="/panel/averias"
                    variant="contained"
                    size="small"
                    startIcon={<BuildOutlinedIcon />}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    {esVecino ? "Reportar avería" : "Abrir averías"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 3 }}>
                <Stack
                  spacing={2}
                  sx={{ height: "100%", justifyContent: "space-between" }}
                >
                  <Box>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="h6" component="h2">
                        Mensajes y notas
                      </Typography>
                      <Chip
                        size="small"
                        label="Disponible"
                        color="success"
                        variant="outlined"
                      />
                    </Stack>
                    <Typography color="text.secondary" sx={{ mt: 2 }}>
                      {esVecino
                        ? "Consulta las notas de la junta para tu apartamento y envía mensajes."
                        : "Notas por apartamento y periodo, mensajes de vecinos y observación general del recibo."}
                    </Typography>
                  </Box>
                  <Button
                    component={NextLink}
                    href="/panel/notas"
                    variant="contained"
                    size="small"
                    startIcon={<ChatOutlinedIcon />}
                    sx={{ alignSelf: "flex-start" }}
                  >
                    {esVecino ? "Ver mensajes" : "Abrir notas"}
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 3 }}>
                <Stack
                  spacing={2}
                  sx={{ height: "100%", justifyContent: "space-between" }}
                >
                  <Box>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="h6" component="h2">
                        {cobranzaTitle}
                      </Typography>
                      <Chip
                        size="small"
                        label="Disponible"
                        color="success"
                        variant="outlined"
                      />
                    </Stack>
                    <Typography color="text.secondary" sx={{ mt: 2 }}>
                      {cobranzaDescription}
                    </Typography>
                  </Box>
                  <Button
                    component={NextLink}
                    href="/panel/cobranza"
                    variant="contained"
                    size="small"
                    sx={{ alignSelf: "flex-start" }}
                  >
                     {cobranzaAction}
                   </Button>
                 </Stack>
               </CardContent>
             </Card>
           </Grid>

           <Grid size={{ xs: 12, md: 4 }}>
             <Card sx={{ height: "100%" }}>
               <CardContent sx={{ p: 3 }}>
                 <Stack
                   spacing={2}
                   sx={{ height: "100%", justifyContent: "space-between" }}
                 >
                   <Box>
                     <Stack
                       direction="row"
                       sx={{
                         justifyContent: "space-between",
                         alignItems: "center",
                       }}
                     >
                       <Typography variant="h6" component="h2">
                         {gasTitle}
                       </Typography>
                       <Chip
                         size="small"
                         label="Disponible"
                         color="success"
                         variant="outlined"
                       />
                     </Stack>
                     <Typography color="text.secondary" sx={{ mt: 2 }}>
                       {gasDescription}
                     </Typography>
                   </Box>
                   <Button
                     component={NextLink}
                     href="/panel/gas"
                     variant="contained"
                     size="small"
                     sx={{ alignSelf: "flex-start" }}
                   >
                     {gasAction}
                   </Button>
                 </Stack>
               </CardContent>
             </Card>
           </Grid>

           {perfil?.rol === "ADMIN" ? (
            <Grid size={{ xs: 12, md: 4 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent sx={{ p: 3 }}>
                  <Stack
                    spacing={2}
                    sx={{ height: "100%", justifyContent: "space-between" }}
                  >
                    <Box>
                      <Stack
                        direction="row"
                        sx={{
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography variant="h6" component="h2">
                          Padrón y usuarios
                        </Typography>
                        <Chip
                          size="small"
                          label="Disponible"
                          color="success"
                          variant="outlined"
                        />
                      </Stack>
                      <Typography color="text.secondary" sx={{ mt: 2 }}>
                        Apartamentos, propietarios e inquilinos, locales y cuentas
                        de acceso.
                      </Typography>
                    </Box>
                    <Button
                      component={NextLink}
                      href="/panel/padron"
                      variant="contained"
                      size="small"
                      startIcon={<ApartmentIcon />}
                      sx={{ alignSelf: "flex-start" }}
                    >
                      Abrir padrón
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ) : null}

          {perfil?.rol === "ADMIN" || perfil?.rol === "CONTADOR" ? (
            <Grid size={{ xs: 12, md: 4 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent sx={{ p: 3 }}>
                  <Stack
                    spacing={2}
                    sx={{ height: "100%", justifyContent: "space-between" }}
                  >
                    <Box>
                      <Stack
                        direction="row"
                        sx={{
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography variant="h6" component="h2">
                          Locales comerciales
                        </Typography>
                        <Chip
                          size="small"
                          label="Disponible"
                          color="success"
                          variant="outlined"
                        />
                      </Stack>
                      <Typography color="text.secondary" sx={{ mt: 2 }}>
                        Cuotas de alquiler por local, contratos y registro de
                        pagos en su cuenta propia.
                      </Typography>
                    </Box>
                    <Button
                      component={NextLink}
                      href="/panel/locales"
                      variant="contained"
                      size="small"
                      startIcon={<StorefrontIcon />}
                      sx={{ alignSelf: "flex-start" }}
                    >
                      Abrir locales
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ) : null}

          {perfil?.rol === "ADMIN" || perfil?.rol === "CONTADOR" ? (
            <Grid size={{ xs: 12, md: 4 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent sx={{ p: 3 }}>
                  <Stack
                    spacing={2}
                    sx={{ height: "100%", justifyContent: "space-between" }}
                  >
                    <Box>
                      <Stack
                        direction="row"
                        sx={{
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography variant="h6" component="h2">
                          Ingresos, egresos y conciliación
                        </Typography>
                        <Chip
                          size="small"
                          label="Disponible"
                          color="success"
                          variant="outlined"
                        />
                      </Stack>
                      <Typography color="text.secondary" sx={{ mt: 2 }}>
                        Egresos por cuenta, otros ingresos, estado financiero
                        mensual y conciliación bancaria.
                      </Typography>
                    </Box>
                    <Button
                      component={NextLink}
                      href="/panel/egresos"
                      variant="contained"
                      size="small"
                      startIcon={<AccountBalanceIcon />}
                      sx={{ alignSelf: "flex-start" }}
                    >
                      Abrir finanzas
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ) : null}

          {perfil?.rol === "ADMIN" || perfil?.rol === "CONTADOR" ? (
            <Grid size={{ xs: 12, md: 4 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent sx={{ p: 3 }}>
                  <Stack
                    spacing={2}
                    sx={{ height: "100%", justifyContent: "space-between" }}
                  >
                    <Box>
                      <Stack
                        direction="row"
                        sx={{
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography variant="h6" component="h2">
                          Reportes y exportación
                        </Typography>
                        <Chip
                          size="small"
                          label="Disponible"
                          color="success"
                          variant="outlined"
                        />
                      </Stack>
                      <Typography color="text.secondary" sx={{ mt: 2 }}>
                        Relación de cobranza, estado de cuenta por apartamento e
                        ingresos/egresos en Excel y PDF.
                      </Typography>
                    </Box>
                    <Button
                      component={NextLink}
                      href="/panel/reportes"
                      variant="contained"
                      size="small"
                      startIcon={<AssessmentOutlinedIcon />}
                      sx={{ alignSelf: "flex-start" }}
                    >
                      Abrir reportes
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ) : null}
        </Grid>
      </Container>
    </Box>
  );
}
