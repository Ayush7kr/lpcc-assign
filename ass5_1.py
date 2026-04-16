import re


class TACGenerator:
    def __init__(self):
        self.line_count = 100
        self.temp_count = 1

    def get_line(self, increment=0):
        val = self.line_count
        self.line_count += increment
        return val

    def get_temp(self):
        temp = f"t{self.temp_count}"
        self.temp_count += 1
        return temp

    def process_body(self, body_str, return_to_line):
        """Parses and prints multiple statements within a loop body."""
        statements = [s.strip() for s in body_str.split(';') if s.strip()]
        for stmt in statements:
            if '=' in stmt:
                var, expr = [x.strip() for x in stmt.split('=')]
                t = self.get_temp()
                print(f"{self.get_line(1)}) {t} = {expr}")
                print(f"{self.get_line(1)}) {var} = {t}")

        # Every body ends with a jump back to either the update or condition
        print(f"{self.get_line(1)}) goto {return_to_line}")

    def generate_for(self, loop_str):
        match = re.search(r'for\((.*);(.*);(.*)\)\s*\{(.*)\}', loop_str)
        if not match: return

        init, cond, update, body = [x.strip() for x in match.groups()]
        print(f"\n--- TAC for: {loop_str} ---")

        # 1. Init
        print(f"{self.get_line(1)}) {init}")

        # 2. Condition
        cond_line = self.get_line()
        # Note: In a real compiler, we'd calculate the jump offset after parsing body.
        # Here we use a placeholder 'exit' for simplicity.
        print(f"{self.get_line(1)}) If {cond} goto {self.line_count + 2}")
        print(f"{self.get_line(1)}) goto EXIT_LOOP")

        # 3. Body
        # We need to know where the update starts so the body can jump to it
        # This is a bit of a "chicken and egg" problem in one-pass scripts,
        # so we calculate expected lines based on statement count.
        body_start = self.line_count
        update_line = body_start + (len([s for s in body.split(';') if s.strip()]) * 2)

        self.process_body(body, update_line)

        # 4. Update
        var_upd = update.split('++')[0] if '++' in update else update.split('=')[0]
        print(f"{self.get_line(1)}) t_upd = {var_upd} + 1")
        print(f"{self.get_line(1)}) {var_upd} = t_upd")
        print(f"{self.get_line(1)}) goto {cond_line}")

    def generate_while(self, loop_str):
        match = re.search(r'while\((.*)\)\s*\{(.*)\}', loop_str)
        if not match: return

        cond, body = [x.strip() for x in match.groups()]
        print(f"\n--- TAC for: {loop_str} ---")

        cond_line = self.get_line()
        print(f"{self.get_line(1)}) If {cond} goto {self.line_count + 2}")
        print(f"{self.get_line(1)}) goto EXIT_LOOP")

        # Process multiple body statements, jumping back to condition
        self.process_body(body, cond_line)


def run_from_file(filename):
    generator = TACGenerator()
    try:
        with open(filename, 'r') as file:
            for line in file:
                line = line.strip()
                if line.startswith("for"):
                    generator.generate_for(line)
                elif line.startswith("while"):
                    generator.generate_while(line)
    except FileNotFoundError:
        print(f"Error: {filename} not found.")


if __name__ == "__main__":
    # Example input file content:
    # for(i=0; i<10; i++) { x=y+z; a=b*c }
    run_from_file("input_loops.txt")