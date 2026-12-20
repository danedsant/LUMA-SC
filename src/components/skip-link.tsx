import Box from "@mui/material/Box";

export function SkipLink() {
  return (
    <Box
      component="a"
      href="#contenido"
      sx={{
        position: "absolute",
        left: 16,
        top: -100,
        zIndex: 2000,
        px: 2,
        py: 1,
        borderRadius: 1,
        bgcolor: "primary.main",
        color: "primary.contrastText",
        fontWeight: 600,
        "&:focus": {
          top: 16,
        },
      }}
    >
      Saltar al contenido
    </Box>
  );
}
