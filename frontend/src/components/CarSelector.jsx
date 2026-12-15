export const CarSelector = ({ cars, activeIndex, onChange }) => (
  <nav className="cars-strip" aria-label="Select a car" data-testid="career-car-selector">
    {cars.map((car, index) => (
      <button type="button" key={car.id} onClick={() => onChange(index)}
        aria-label={`${car.year} ${car.team} ${car.model}`}
        aria-current={index === activeIndex ? "step" : undefined}
        data-testid={`cars-select-${car.year}-button`}>
        <img src={`/images/cars/studio/${car.id}.webp`} width="1824" height="760"
          loading="lazy" alt="" draggable="false" />
        <span>{car.year}</span><small>{car.model.split(" ")[0]}</small>
      </button>
    ))}
  </nav>
);
