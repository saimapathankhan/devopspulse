import Icon from '../components/Icon';

export default function ComingSoon({ icon, title, text, phase }) {
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Operations / {title}</span>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="card soon">
        <div className="soon-icon"><Icon name={icon} /></div>
        <h2>{title} module</h2>
        <p>{text}</p>
        <span className="soon-tag">Coming in {phase}</span>
      </div>
    </div>
  );
}