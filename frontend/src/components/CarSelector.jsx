export const CarSelector = ({ cars, activeIndex, onChange }) => (
  <nav className="cars-strip" aria-label="Select a car" data-testid="career-car-selector">
    {cars.map((car, index) => (
      <button type="button" key={car.id} onClick={() => onChange(index)}
        aria-label={`${car.year} ${car.team} ${car.model}`}
        aria-current={index === activeIndex ? "step" : undefined}
        data-testid={`cars-select-${car.year}-button`}>
        <img src={car.image} style={{ objectPosition: car.imagePosition }} alt="" draggable="false" />
        <span>{car.year}</span><small>{car.model.split(" ")[0]}</small>
      </button>
    ))}
  </nav>
);
