import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";

export default function NotFound() {
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 8, md: 12 } }}>
      <Stack spacing={2.5} sx={{ alignItems: "flex-start" }}>
        <Typography variant="overline" color="text.secondary">
          Error 404
        </Typography>
        <Typography variant="h4" component="h1">
          Página no encontrada
        </Typography>
        <Typography color="text.secondary">
          La página que buscas no existe o fue movida.
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <Button component={NextLink} href="/" variant="contained">
            Ir al inicio
          </Button>
          <Button component={NextLink} href="/panel" variant="outlined">
            Ir al panel
          </Button>
        </Stack>
      </Stack>
    </Container>
  );
}
