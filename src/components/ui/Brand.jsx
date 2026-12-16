export function Brand() {
  return (
    <div className="brand stringstack-brand">
      <img
        className="stringstack-logo"
        src={`${import.meta.env.BASE_URL}stringstack-symbol.png`}
        alt="StringStack"
        width="44"
        height="44"
      />
    </div>
  )
}
