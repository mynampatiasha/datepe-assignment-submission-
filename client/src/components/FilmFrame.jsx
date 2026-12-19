// A 35mm-style film frame: sprocket holes and edge printing around a photo.
export default function FilmFrame({ children, frame = '1', className = '', tone = 'dark' }) {
  return (
    <div className={`film film--${tone} ${className}`}>
      <div className="film__edge" aria-hidden="true">
        <span>DATEPE 400</span>
        <span>▸ {frame}A</span>
      </div>
      <div className="film__window">{children}</div>
      <div className="film__edge film__edge--bottom" aria-hidden="true">
        <span>{frame}</span>
        <span>SAFETY FILM</span>
      </div>
    </div>
  );
}
