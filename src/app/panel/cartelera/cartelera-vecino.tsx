import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { AnuncioConAdjunto } from "@/lib/cartelera";
import { formatDateTime } from "@/lib/format";

type Props = {
  roleLabel: string;
  anuncios: AnuncioConAdjunto[];
};

export function CarteleraVecino({ roleLabel, anuncios }: Props) {
  return (
    <Stack spacing={3}>
      <Stack spacing={0.75}>
        <Typography
          variant="overline"
          color="primary.main"
          sx={{ letterSpacing: 1.5 }}
        >
          {roleLabel}
        </Typography>
        <Typography variant="h4" component="h1">
          Cartelera
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
          Anuncios y normativas publicados para la comunidad.
        </Typography>
      </Stack>

      {anuncios.length === 0 ? (
        <Alert severity="info">
          Aún no hay anuncios publicados.
        </Alert>
      ) : (
        <Stack spacing={2}>
          {anuncios.map((anuncio) => (
            <Card key={anuncio.id}>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  sx={{
                    justifyContent: "space-between",
                    alignItems: { xs: "flex-start", sm: "center" },
                    mb: 1.5,
                  }}
                >
                  <Typography variant="h6" component="h2">
                    {anuncio.titulo}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    color="success"
                    label={formatDateTime(anuncio.fecha_publicacion)}
                  />
                </Stack>
                <Typography
                  variant="body2"
                  sx={{ whiteSpace: "pre-wrap", color: "text.primary" }}
                >
                  {anuncio.cuerpo}
                </Typography>
                {anuncio.adjuntoUrl ? (
                  <Box sx={{ mt: 2 }}>
                    <Button
                      component="a"
                      href={anuncio.adjuntoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="outlined"
                      size="small"
                    >
                      Ver adjunto
                    </Button>
                  </Box>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
