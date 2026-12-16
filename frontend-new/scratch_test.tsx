const Comp = () => {
  const isXs = true;
  const teamMembers = [] as unknown[];
  return (
    <div>
      {teamMembers.length > 0 ? isXs ? (
        <div>grid</div>
      ) : (
        <div>table</div>
      ) : (
        <div>empty</div>
      )}
    </div>
  );
};
export default Comp;
