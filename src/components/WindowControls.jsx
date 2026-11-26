import useWindowStore from "#store/window.js";

const WindowControls = ({ target }) => {
  const { closeWindow, minimizeWindow, toggleMaximize } = useWindowStore();

  return (
    <div id="window-controls">
      <button type="button" className="close" aria-label="Close" onClick={() => closeWindow(target)} />
      <button
        type="button"
        className="minimize"
        aria-label="Minimize"
        onClick={() => minimizeWindow(target)}
      />
      <button
        type="button"
        className="maximize"
        aria-label="Maximize"
        onClick={() => toggleMaximize(target)}
      />
    </div>
  );
};

export default WindowControls;
